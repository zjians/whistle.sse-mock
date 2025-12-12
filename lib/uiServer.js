/**
 * UI 服务器模块
 * 提供配置界面 API
 */

const path = require('path');
const fs = require('fs');
const storage = require('./storage');

module.exports = (server, options) => {
  // 解析 JSON body
  const parseBody = (req) => {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', chunk => {
        body += chunk.toString();
      });
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch (e) {
          resolve({});
        }
      });
      req.on('error', reject);
    });
  };

  // 发送 JSON 响应
  const sendJson = (res, data, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
  };

  // 发送 HTML 响应
  const sendHtml = (res, html) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  };

  server.on('request', async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = url.pathname;

    try {
      // 首页 - 返回配置界面
      if (pathname === '/' || pathname === '/index.html') {
        const htmlPath = path.join(__dirname, '../public/index.html');
        const html = fs.readFileSync(htmlPath, 'utf8');
        sendHtml(res, html);
        return;
      }

      // API: 获取所有配置
      if (pathname === '/api/configs' && req.method === 'GET') {
        const config = storage.getConfig();
        sendJson(res, { success: true, data: config.configs || {} });
        return;
      }

      // API: 获取配置名称列表
      if (pathname === '/api/config-names' && req.method === 'GET') {
        const names = storage.getConfigNames();
        sendJson(res, { success: true, data: names });
        return;
      }

      // API: 获取单个配置
      if (pathname.startsWith('/api/config/') && req.method === 'GET') {
        const name = pathname.replace('/api/config/', '');
        const config = storage.getConfigByName(decodeURIComponent(name));
        if (config) {
          sendJson(res, { success: true, data: config });
        } else {
          sendJson(res, { success: false, error: '配置不存在' }, 404);
        }
        return;
      }

      // API: 保存配置
      if (pathname === '/api/config' && req.method === 'POST') {
        const body = await parseBody(req);
        const { name, ...configData } = body;
        if (!name) {
          sendJson(res, { success: false, error: '配置名称不能为空' }, 400);
          return;
        }
        const success = storage.saveConfigByName(name, configData);
        sendJson(res, { success, message: success ? '保存成功' : '保存失败' });
        return;
      }

      // API: 删除配置
      if (pathname.startsWith('/api/config/') && req.method === 'DELETE') {
        const name = pathname.replace('/api/config/', '');
        const success = storage.deleteConfigByName(decodeURIComponent(name));
        sendJson(res, { success, message: success ? '删除成功' : '删除失败' });
        return;
      }

      // API: 测试 SSE 流
      if (pathname === '/api/test-sse' && req.method === 'GET') {
        const configName = url.searchParams.get('config') || 'default';
        const sseConfig = storage.getConfigByName(configName);
        
        if (!sseConfig) {
          sendJson(res, { success: false, error: '配置不存在' }, 404);
          return;
        }

        // 设置 SSE 响应头
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive'
        });

        let closed = false;
        let currentIndex = 0;
        let timer = null;

        req.on('close', () => {
          closed = true;
          if (timer) clearTimeout(timer);
        });

        const sendNext = () => {
          if (closed) return;
          
          const messages = sseConfig.messages || [];
          if (currentIndex >= messages.length) {
            res.end();
            return;
          }
          
          const message = messages[currentIndex];
          const delay = message.delay !== undefined ? message.delay : 100;
          
          timer = setTimeout(() => {
            if (closed) return;
            
            let output = '';
            if (message.event) output += `event: ${message.event}\n`;
            if (message.id) output += `id: ${message.id}\n`;
            const data = message.data || message;
            output += `data: ${typeof data === 'object' ? JSON.stringify(data) : data}\n\n`;
            
            res.write(output);
            currentIndex++;
            sendNext();
          }, delay);
        };

        sendNext();
        return;
      }

      // 404
      sendJson(res, { success: false, error: 'Not Found' }, 404);

    } catch (error) {
      console.error('UI Server Error:', error);
      sendJson(res, { success: false, error: error.message }, 500);
    }
  });
};

