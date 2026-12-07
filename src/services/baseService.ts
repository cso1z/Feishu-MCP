import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { Readable } from 'node:stream';
import { json as readJson } from 'node:stream/consumers';
import FormData from 'form-data';
import { Logger } from '../utils/logger.js';
import { formatErrorMessage, AuthRequiredError, ScopeInsufficientError } from '../utils/error.js';
import { Config } from '../utils/config.js';
import {
  TokenCacheManager,
  UserContextManager,
  AuthUtils,
  MissingUserKeyError,
  assertExplicitUserKey,
  isConfiguredUserKeyProvided,
} from '../utils/auth/index.js';
import { getRequiredScopes } from './constants/feishuScopes.js';
import { ModuleRegistry } from '../modules/index.js';

/**
 * API请求错误接口
 */
export interface ApiError {
  status: number;
  err: string;
  apiError?: any;
  logId?: string;
}

/**
 * API响应接口
 */
export interface ApiResponse<T = any> {
  code: number;
  msg: string;
  data: T;
  log_id?: string;
}

/**
 * 可重建请求体的工厂。用于 FormData 等一次性流在认证重试时重新创建。
 */
type RequestDataFactory = () => any;

/**
 * API服务基类
 * 提供通用的HTTP请求处理和认证功能
 */
export abstract class BaseApiService {

  /**
   * 获取API基础URL
   * @returns API基础URL
   */
  protected abstract getBaseUrl(): string;

  /**
   * 获取访问令牌
   * @param userKey 用户标识（可选）
   * @returns 访问令牌
   */
  protected abstract getAccessToken(userKey?: string): Promise<string>;

  /**
   * 检查是否是 stdio 模式
   * @returns 如果是 stdio 模式返回 true
   */
  private isStdioMode(): boolean {
    return process.env.NODE_ENV === "cli" || process.argv.includes("--stdio");
  }

  /**
   * 处理API错误
   * @param error 错误对象
   * @param message 错误上下文消息
   * @throws 标准化的API错误
   */
  protected handleApiError(error: any, message: string): never {
    Logger.error('[API] request failed', { status: error?.response?.status ?? error?.status, code: error?.response?.data?.code ?? error?.apiError?.code });
    
    // 如果已经是格式化的API错误，直接重新抛出
    if (error && typeof error === 'object' && 'status' in error && 'err' in error) {
      throw error;
    }
    
    // 处理Axios错误
    if (error instanceof AxiosError && error.response) {
      const responseData = error.response.data;
      const apiError: ApiError = {
        status: error.response.status,
        err: formatErrorMessage(error, message),
        apiError: responseData,
        logId: responseData?.log_id
      };
      throw apiError;
    }
    
    // 处理其他类型的错误
    const errorMessage = error instanceof Error 
      ? error.message 
      : (typeof error === 'string' ? error : '未知错误');
    
    throw {
      status: 500,
      err: formatErrorMessage(error, message),
      apiError: {
        code: -1,
        msg: errorMessage,
        error
      }
    } as ApiError;
  }
  
  /**
   * 执行API请求
   * @param endpoint 请求端点
   * @param method 请求方法
   * @param data 请求数据
   * @param needsAuth 是否需要认证
   * @param additionalHeaders 附加请求头
   * @param responseType 响应类型
   * @param retry 是否允许重试，默认为false
   * @returns 响应数据
   */
  protected async request<T = any>(
    endpoint: string,
    method: string = 'GET',
    data?: any | RequestDataFactory,
    needsAuth: boolean = true,
    additionalHeaders?: Record<string, string>,
    responseType?: 'json' | 'arraybuffer' | 'blob' | 'document' | 'text' | 'stream',
    retry: boolean = false
  ): Promise<T> {
    // FormData 是一次性流；传入工厂时，每次请求（包括认证重试）都重新创建请求体。
    const requestData = typeof data === 'function' ? data() : data;

    // 获取用户上下文
    let userKey: string;
    let baseUrl: string;
    let isUserKeyProvided: boolean;
    
    if (this.isStdioMode()) {
      // stdio 模式下使用配置中的 userKey
      const config = Config.getInstance();
      userKey = config.feishu.userKey;
      isUserKeyProvided = isConfiguredUserKeyProvided(userKey);
      
      // 安全检查：user 认证模式下，userKey 为默认值 'stdio' 时存在共享缓存键风险
      // 多个 stdio 进程在同一机器上运行时，若都使用默认 'stdio'，会共享同一缓存 token
      if (config.feishu.authType === 'user' && (!userKey || userKey === 'stdio')) {
        Logger.warnOnce('[BaseService] user 认证模式下使用默认 userKey "stdio"，多个进程可能共享同一缓存 token。建议通过 FEISHU_USER_KEY 环境变量或 --user-key 参数设置唯一用户标识');
      }
      
      baseUrl = `http://localhost:${config.server.port}`;
    } else {
      // HTTP 模式下从 UserContextManager 读取
      const userContextManager = UserContextManager.getInstance();
      userKey = userContextManager.getUserKey();
      baseUrl = userContextManager.getBaseUrl();
      isUserKeyProvided = userContextManager.isUserKeyProvided();
    }

    const config = Config.getInstance().feishu;
    assertExplicitUserKey(
      config.authType,
      config.requireUserKey,
      isUserKeyProvided,
      this.isStdioMode() ? 'stdio' : UserContextManager.getInstance().getUserKeyMode()
    );
    
    const clientKey = AuthUtils.generateClientKey(userKey);

    try {
      // 构建请求URL
      const url = `${this.getBaseUrl()}${endpoint}`;

      // 准备请求头
      const headers: Record<string, string> = {
        ...additionalHeaders
      };

      // 如果数据是FormData，合并FormData的headers
      // 否则设置为application/json
      if (requestData instanceof FormData) {
        Object.assign(headers, requestData.getHeaders());
      } else {
        headers['Content-Type'] = 'application/json';
      }
      
      // 添加认证令牌
      if (needsAuth) {
        const accessToken = await this.getAccessToken(userKey);
        headers['Authorization'] = `Bearer ${accessToken}`;
      }
      
      // 构建请求配置
      const config: AxiosRequestConfig = {
        method,
        url,
        headers,
        data: method !== 'GET' ? requestData : undefined,
        params: method === 'GET' ? requestData : undefined,
        responseType: responseType || 'json'
      };
      
      // 发送请求
      const response = await axios<ApiResponse<T>>(config);

      // Feishu can return a JSON error instead of a file, even with HTTP 200.
      if (responseType === 'stream' && response.data instanceof Readable && !response.headers['content-disposition'] &&
          response.headers['content-type']?.includes('application/json')) {
        const data = await readJson(response.data);
        throw new AxiosError('Expected a file download', undefined, response.config, undefined, { ...response, data });
      }
      
      // 单条结构化日志：记录请求摘要和响应状态
      Logger.debug(`[API] ${method} ${endpoint.split('/')[1]} → ${response.status}${
        response.data?.code !== undefined ? ` (code: ${response.data.code})` : ''
      }`);
      
      // 对于非JSON响应，直接返回数据
      if (responseType && responseType !== 'json') {
        return response.data as T;
      }
      
      // 检查API错误（仅对JSON响应）
      if (response.data && typeof response.data.code === 'number' && response.data.code !== 0) {
        Logger.error(`API返回错误码: ${response.data.code}, HTTP: ${response.status}`);
        throw {
          status: response.status,
          err: response.data.msg || 'API返回错误码',
          apiError: response.data,
          logId: response.data.log_id
        } as ApiError;
      }
      
      // 返回数据
      return response.data.data;
    } catch (error) {
      const config = Config.getInstance().feishu;

      // 优先处理权限不足异常
      if (error instanceof ScopeInsufficientError) {
        return this.handleScopeInsufficientError(error);
      }

      // 处理授权异常
      if (error instanceof AuthRequiredError) {
         return this.handleAuthFailure(config.authType==="tenant", clientKey, baseUrl, userKey, error.shouldClearCache);
      }

      if (error instanceof MissingUserKeyError) {
        throw error;
      }

      // Decode failed downloads before the normal token refresh and error handling.
      if (error instanceof AxiosError && error.response?.data instanceof Readable) {
        const response = error.response;
        response.data = await readJson(response.data).catch(() => ({
          code: response.status, msg: response.statusText || 'Download failed',
        }));
      }

      const tokenError = new Set<number>([
        4001,         // Invalid token, please refresh
        20006,        // 过期 User Access Token
        20013,        // get tenant access token fail
        99991663,     // Invalid access token for authorization (often tenant token)
        99991668,     // Invalid access token for authorization (user token)
        99991677,     // user token expire
        99991669,     // invalid user refresh token
        99991664,     // invalid app token
        99991665      // invalid tenant code
      ]);
      // 处理认证相关错误（401, 403等 或 明确的 token 错误码）
      if (error instanceof AxiosError && error.response && tokenError.has(Number(error.response.data?.code))) {
        Logger.warn(`认证失败 (${error.response.status}) code=${error.response.data?.code}`);

        // 获取配置和token缓存管理器
        const tokenCacheManager = TokenCacheManager.getInstance();

        // 如果已经重试过，直接处理认证失败
        if (retry) {
          return this.handleAuthFailure(config.authType==="tenant", clientKey, baseUrl, userKey);
        }

        // 根据认证类型处理token过期
        if (config.authType === 'tenant') {
          return this.handleTenantTokenExpired(tokenCacheManager, clientKey, endpoint, method, data, needsAuth, additionalHeaders, responseType);
        } else {
          return this.handleUserTokenExpired(tokenCacheManager, clientKey, endpoint, method, data, needsAuth, additionalHeaders, responseType,baseUrl, userKey);
        }
      }
      // 处理其他错误
      this.handleApiError(error, `API请求失败 (${endpoint})`);
    }
  }
  
  /**
   * GET请求
   * @param endpoint 请求端点
   * @param params 请求参数
   * @param needsAuth 是否需要认证
   * @returns 响应数据
   */
  protected async get<T = any>(endpoint: string, params?: any | RequestDataFactory, needsAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, 'GET', params, needsAuth);
  }
  
  /**
   * POST请求
   * @param endpoint 请求端点
   * @param data 请求数据
   * @param needsAuth 是否需要认证
   * @returns 响应数据
   */
  protected async post<T = any>(endpoint: string, data?: any | RequestDataFactory, needsAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, 'POST', data, needsAuth);
  }
  
  /**
   * PUT请求
   * @param endpoint 请求端点
   * @param data 请求数据
   * @param needsAuth 是否需要认证
   * @returns 响应数据
   */
  protected async put<T = any>(endpoint: string, data?: any, needsAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, 'PUT', data, needsAuth);
  }
  
  /**
   * PATCH请求
   * @param endpoint 请求端点
   * @param data 请求数据
   * @param needsAuth 是否需要认证
   * @returns 响应数据
   */
  protected async patch<T = any>(endpoint: string, data?: any, needsAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, 'PATCH', data, needsAuth);
  }
  
  /**
   * DELETE请求
   * @param endpoint 请求端点
   * @param data 请求数据
   * @param needsAuth 是否需要认证
   * @returns 响应数据
   */
  protected async delete<T = any>(endpoint: string, data?: any, needsAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, 'DELETE', data, needsAuth);
  }

  /**
   * 处理权限不足异常
   * @param error 权限不足错误
   */
  private handleScopeInsufficientError(error: ScopeInsufficientError): never {
    throw error;
  }

  /**
   * 处理认证失败
   * @param tenant 是否是tenant
   * @param clientKey 客户端键
   * @param baseUrl 基础URL
   * @param userKey 用户键
   * @param shouldClearCache 是否清除缓存（默认 true；当因安全策略拒绝使用缓存时应为 false，避免影响其他合法请求）
   */
  private handleAuthFailure(tenant: boolean, clientKey: string, baseUrl: string, userKey: string, shouldClearCache: boolean = true): never {
    const tokenCacheManager = TokenCacheManager.getInstance();

    if (tenant) {
      tokenCacheManager.removeTenantToken(clientKey);
      throw new Error('租户访问令牌获取失败，请检查应用配置');
    } else {
      if (shouldClearCache) {
        tokenCacheManager.removeUserToken(clientKey);
        const authUrl = this.generateUserAuthUrl(baseUrl, userKey);
        Logger.infoOnce('[认证] 需要用户授权，授权链接已生成');
        throw new Error(`你需要在给用户展示如下信息：/"请在浏览器打开以下链接进行授权：\n\n[点击授权](${authUrl})/n`);
      } else {
        Logger.warnOnce('[认证] 因安全策略拒绝使用缓存，需要提供 user-key');
        throw new Error('需要提供 user-key 以标识用户身份。请在请求中添加 user-key 请求头或 userKey 查询参数，例如：\n\n- SSE 模式：在连接 URL 中添加 ?userKey=<你的用户标识>\n- StreamableHTTP 模式：在请求头中添加 user-key: <你的用户标识>\n\n建议使用随机且相对复杂的字符串（如 UUID）作为 user-key，避免使用简单可预测的值（如用户名、数字ID等），以防止缓存键被碰撞攻击。未提供 user-key 时无法安全获取用户访问令牌');
      }
    }
  }

  /**
   * 处理租户token过期
   * @param tokenCacheManager token缓存管理器
   * @param clientKey 客户端键
   * @param endpoint 请求端点
   * @param method 请求方法
   * @param data 请求数据
   * @param needsAuth 是否需要认证
   * @param additionalHeaders 附加请求头
   * @param responseType 响应类型
   * @returns 响应数据
   */
  private async handleTenantTokenExpired<T>(
    tokenCacheManager: TokenCacheManager,
    clientKey: string,
    endpoint: string,
    method: string,
    data: any,
    needsAuth: boolean,
    additionalHeaders: Record<string, string> | undefined,
    responseType: 'json' | 'arraybuffer' | 'blob' | 'document' | 'text' | 'stream' | undefined
  ): Promise<T> {
    tokenCacheManager.removeTenantToken(clientKey);
    return await this.request<T>(endpoint, method, data, needsAuth, additionalHeaders, responseType, true);
  }

  /**
   * 处理用户token过期
   * @param tokenCacheManager token缓存管理器
   * @param clientKey 客户端键
   * @param endpoint 请求端点
   * @param method 请求方法
   * @param data 请求数据
   * @param needsAuth 是否需要认证
   * @param additionalHeaders 附加请求头
   * @param responseType 响应类型
   * @returns 响应数据
   */
  private async handleUserTokenExpired<T>(
    tokenCacheManager: TokenCacheManager,
    clientKey: string,
    endpoint: string,
    method: string,
    data: any,
    needsAuth: boolean,
    additionalHeaders: Record<string, string> | undefined,
    responseType: 'json' | 'arraybuffer' | 'blob' | 'document' | 'text' | 'stream' | undefined,
    baseUrl: string,
    userKey: string
  ): Promise<T> {
    const tokenStatus = tokenCacheManager.checkUserTokenStatus(clientKey);

    if (tokenStatus.canRefresh && !tokenStatus.isExpired) {
      const tokenInfo = tokenCacheManager.getUserTokenInfo(clientKey);
      if (tokenInfo) {
        tokenInfo.expires_at = Math.floor(Date.now() / 1000) - 1;
        tokenCacheManager.cacheUserToken(clientKey, tokenInfo, undefined, Logger.maskUserKey(userKey));
      }
      return await this.request<T>(endpoint, method, data, needsAuth, additionalHeaders, responseType, true);
    } else {
      tokenCacheManager.removeUserToken(clientKey);
      return this.handleAuthFailure(false, clientKey, baseUrl, userKey);
    }
  }

  /**
   * 生成用户授权URL
   * @param baseUrl 基础URL
   * @param userKey 用户键
   * @returns 授权URL
   */
  private generateUserAuthUrl(baseUrl: string, userKey: string): string {
    const config = Config.getInstance();
    const { appId, appSecret, authBaseUrl, publicBaseUrl } = config.feishu;
    const clientKey = AuthUtils.generateClientKey(userKey);
    const redirectBaseUrl = this.resolveOAuthBaseUrl(baseUrl, publicBaseUrl);
    const redirect_uri = `${redirectBaseUrl}/callback`;
    const authType = config.feishu.authType;
    const enabledIds = config.features.enabledModules;
    const effectiveModules = ModuleRegistry.getEnabledModules(enabledIds, authType).map(m => m.id);
    const scopeList = getRequiredScopes(effectiveModules, authType);
    const scope = encodeURIComponent(scopeList.join(' '));
    const state = AuthUtils.encodeState(appId, appSecret, clientKey, redirect_uri, Logger.maskUserKey(userKey));

    return `${authBaseUrl}/open-apis/authen/v1/authorize?client_id=${appId}&redirect_uri=${encodeURIComponent(redirect_uri)}&scope=${scope}&state=${encodeURIComponent(state)}`;
  }

  private resolveOAuthBaseUrl(baseUrl: string, publicBaseUrl?: string): string {
    if (!publicBaseUrl) return baseUrl;

    try {
      const parsed = new URL(baseUrl);
      const host = parsed.hostname.toLowerCase();
      if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
        return baseUrl;
      }
    } catch {
      return publicBaseUrl;
    }

    return publicBaseUrl;
  }
}
