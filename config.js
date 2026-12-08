/**
 * 全局配置 —— 团队最常改的文件，改完保存即生效，不用动页面代码
 * 详细步骤见 README.md
 */
module.exports = {
  // 【额度总开关】true = 真实 AI 模式，提交会调用云端模型并消耗额度
  // 分发给团队其他成员前，建议改回 false（演示模式零调用、零消耗）
  USE_REAL_AI: true,

  // 云开发环境 ID：云开发控制台 → 环境 → 环境 ID
  CLOUD_ENV_ID: 'yunzhishutong-d9gx6c1m6696690e8',

  // 云函数名，与 cloudfunctions/ 下的目录名保持一致
  AI_FUNCTION_NAME: 'generatePlan',

  // 每台设备每天最多允许的真实 AI 调用次数（演示模式不消耗、不计数）
  DAILY_CALL_LIMIT: 20,

  // 单次输入最大字数，控制 prompt 体积与 token 消耗
  MAX_INPUT_LENGTH: 1500,

  // 单次最多上传几张试卷/错题照片（云函数里也有同样的上限）
  MAX_IMAGES: 3,

  // 相同输入当天直接复用结果，不重复调用模型
  CACHE_ENABLED: true
}
