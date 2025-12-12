/**
 * 存储模块
 * 用于管理 SSE 配置数据
 */

const fs = require('fs');
const path = require('path');

// 配置文件路径
const CONFIG_FILE = path.join(__dirname, '../data/config.json');

// 默认配置
const defaultConfig = {
  configs: {
    default: {
      name: 'default',
      description: '默认 SSE 配置',
      messages: [
        { data: 'Hello SSE!', delay: 1000 },
        { data: 'This is mock data from whistle.sse-mock', delay: 1000 },
        { data: JSON.stringify({ type: 'message', content: 'JSON 数据示例' }), delay: 1000 },
        { data: '[DONE]', delay: 0 }
      ],
      loop: false
    },
    chatgpt: {
      name: 'chatgpt',
      description: 'ChatGPT 风格 SSE 响应',
      messages: [
        { data: JSON.stringify({ choices: [{ delta: { content: '你' } }] }), delay: 100 },
        { data: JSON.stringify({ choices: [{ delta: { content: '好' } }] }), delay: 100 },
        { data: JSON.stringify({ choices: [{ delta: { content: '！' } }] }), delay: 100 },
        { data: JSON.stringify({ choices: [{ delta: { content: '我' } }] }), delay: 100 },
        { data: JSON.stringify({ choices: [{ delta: { content: '是' } }] }), delay: 100 },
        { data: JSON.stringify({ choices: [{ delta: { content: 'AI' } }] }), delay: 100 },
        { data: JSON.stringify({ choices: [{ delta: { content: '助' } }] }), delay: 100 },
        { data: JSON.stringify({ choices: [{ delta: { content: '手' } }] }), delay: 100 },
        { data: '[DONE]', delay: 0 }
      ],
      loop: false
    }
  }
};

// 确保数据目录存在
function ensureDataDir() {
  const dataDir = path.join(__dirname, '../data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

// 获取配置
function getConfig() {
  try {
    ensureDataDir();
    if (fs.existsSync(CONFIG_FILE)) {
      const content = fs.readFileSync(CONFIG_FILE, 'utf8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.error('读取配置文件失败:', error);
  }
  return defaultConfig;
}

// 保存配置
function saveConfig(config) {
  try {
    ensureDataDir();
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('保存配置文件失败:', error);
    return false;
  }
}

// 获取单个配置
function getConfigByName(name) {
  const config = getConfig();
  return config.configs?.[name] || null;
}

// 保存单个配置
function saveConfigByName(name, sseConfig) {
  const config = getConfig();
  if (!config.configs) {
    config.configs = {};
  }
  config.configs[name] = { ...sseConfig, name };
  return saveConfig(config);
}

// 删除配置
function deleteConfigByName(name) {
  const config = getConfig();
  if (config.configs && config.configs[name]) {
    delete config.configs[name];
    return saveConfig(config);
  }
  return false;
}

// 获取所有配置名称
function getConfigNames() {
  const config = getConfig();
  return Object.keys(config.configs || {});
}

module.exports = {
  getConfig,
  saveConfig,
  getConfigByName,
  saveConfigByName,
  deleteConfigByName,
  getConfigNames,
  defaultConfig
};

