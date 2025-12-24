/**
 * SSE 服务器处理模块
 * 处理代理请求，返回 SSE 流数据（支持分片延时）
 * 
 * 使用方式：在 Whistle Rules 中配置
 *   pattern sse-mock://configName
 *   pattern whistle.sse-mock://configName
 */

const storage = require('./storage');

// 延时函数
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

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
  server.on('request', async (req, res) => {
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
    
    // 消费 POST body（如果有）
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      await new Promise((resolve) => {
        req.on('data', () => {});
        req.on('end', resolve);
        req.on('error', resolve);
      });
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
    
    // 合并 CORS 头和 SSE 响应头
    const responseHeaders = {
      ...corsHeaders,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'Connection': 'keep-alive',
      'Transfer-Encoding': 'chunked',
      'X-Accel-Buffering': 'no'
    };
    
    res.writeHead(200, responseHeaders);
    
    // 标记连接是否已关闭
    let closed = false;
    req.on('close', () => { closed = true; });
    req.on('error', () => { closed = true; });
    res.on('close', () => { closed = true; });
    res.on('error', () => { closed = true; });
    
    // 流式发送消息（带延时）
    const sendMessages = async () => {
      for (let i = 0; i < messages.length; i++) {
        if (closed) break;
        
        const message = messages[i];
        const delay = message.delay !== undefined ? message.delay : 100;
        
        // 先等待延时
        if (delay > 0) {
          await sleep(delay);
        }
        
        if (closed) break;
        
        // 发送消息
        const sseData = formatSSEMessage(message);
        
        try {
          res.write(sseData);
          
          // 尝试 flush
          if (typeof res.flush === 'function') {
            res.flush();
          }
        } catch (err) {
          break;
        }
      }
      
      // 循环模式
      if (!closed && sseConfig.loop) {
        await sendMessages();
      } else {
        res.end();
      }
    };
    
    // 开始发送
    await sendMessages();
  });
};

