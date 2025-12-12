/**
 * Whistle SSE Mock 插件
 * 用于模拟 SSE 流数据，支持自定义数据输入和流式输出
 */

// 导出 server 模块 - 处理代理请求
exports.server = require('./lib/server');

// 导出 uiServer 模块 - 提供配置 UI
exports.uiServer = require('./lib/uiServer');

