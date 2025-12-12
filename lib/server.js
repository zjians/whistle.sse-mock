/**
 * SSE 服务器处理模块
 * 处理代理请求，返回 SSE 流数据
 * 
 * 使用方式：在 Whistle Rules 中配置
 *   pattern sse-mock://configName
 *   pattern whistle.sse-mock://configName
 */

const storage = require('./storage');

// 格式化 SSE 消息
function formatSSEMessage(message) {
  let output = '';
  
  if (message.event) {
    output += `event: ${message.event}\n`;
  }
  
  if (message.id) {
    output += `id: ${message.id}\n`;
  }
  
  const data = message.data !== undefined ? message.data : message;
  if (typeof data === 'object') {
    output += `data: ${JSON.stringify(data)}\n\n`;
  } else {
    output += `data: ${data}\n\n`;
  }
  
  return output;
}

module.exports = (server, options) => {
  server.on('request', (req, res) => {
    const originalReq = req.originalReq || {};
    const ruleValue = originalReq.ruleValue || '';
    
    // 获取请求的 Origin（用于 CORS）
    const origin = req.headers?.origin || req.headers?.Origin || '*';
    
    // 完整的 CORS 响应头
    const corsHeaders = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, HEAD, PATCH',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept, Origin, Cache-Control, Pragma, User-Agent, Referer, DNT, ddmc-longitude, ddmc-build-version, ddmc-channel, ddmc-device-id, ddmc-app-client-id, ddmc-ip, ddmc-api-version, ddmc-city-number, ddmc-latitude, ddmc-station-id, *',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Expose-Headers': 'Content-Type, Content-Length',
      'Access-Control-Max-Age': '86400'
    };
    
    // 处理 OPTIONS 预检请求
    if (req.method === 'OPTIONS') {
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }
    
    // 读取 POST body（如果有），但不处理
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      req.on('data', () => {});
      req.on('end', () => {});
    }
    
    const config = storage.getConfig();
    
    let configName = 'default';
    if (ruleValue && ruleValue.trim()) {
      configName = ruleValue.trim();
    }
    
    const sseConfig = config.configs?.[configName] || config.configs?.['default'] || {
      messages: [
        { data: 'Hello SSE!', delay: 100 },
        { data: 'This is mock data', delay: 100 },
        { data: '[DONE]', delay: 0 }
      ],
      loop: false
    };
    
    const messages = sseConfig.messages || [];
    
    // 一次性返回所有 SSE 数据
    let allData = '';
    for (const message of messages) {
      allData += formatSSEMessage(message);
    }
    
    // 合并 CORS 头和 SSE 响应头
    const responseHeaders = {
      ...corsHeaders,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    };
    
    res.writeHead(200, responseHeaders);
    res.end(allData);
  });
};

