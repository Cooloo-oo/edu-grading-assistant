// api/grade.js - Vercel Serverless Function

// 文心一言API配置
const WENXIN_API_KEY = process.env.WENXIN_API_KEY;
const WENXIN_SECRET_KEY = process.env.WENXIN_SECRET_KEY;

// 学科提示词模板
const PROMPTS = {
    chinese: `你是一位专业的语文教师。请按照以下格式批改这篇《背影》读后感：

【评分】（满分100分）
【亮点】（指出2-3个优点）
【改进建议】（按重要性列出3条具体建议）
【修改示例】（给出1段优化后的文字）

要求：语气温和鼓励，建议具体可行。

读后感内容：`,

    math: `你是一位专业的数学教师。请按照以下格式批改这道数学题：

【题目理解】（确认题目考查的知识点）
【步骤检查】（逐步检查解题逻辑）
【错误定位】（明确指出错误在第几步）
【正确解法】（给出完整正确的解题步骤）
【知识提示】（指出相关知识点和易错点）

要求：条理清晰，帮助学生理解本质。

解题过程：`,

    english: `你是一位专业的英语教师。请按照以下格式批改这篇英语作文：

【总分】（满分100分）
【语法错误】（按原文顺序，格式：原句 → 修改 → 原因）
【中式英语】（指出并给出地道表达）
【表达优化】（给出2-3条优化建议）
【范文参考】（给出1段改写）

要求：分类清晰，修改明确。

作文内容：`
};

// 获取Access Token
async function getAccessToken() {
    const url = `https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=${WENXIN_API_KEY}&client_secret=${WENXIN_SECRET_KEY}`;
    
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        }
    });
    
    const data = await response.json();
    if (data.error) {
        throw new Error(data.error_description || '获取Access Token失败');
    }
    return data.access_token;
}

// 调用文心一言API
async function callWenxin(prompt) {
    const token = await getAccessToken();
    
    const url = `https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/completions?access_token=${token}`;
    
    const requestBody = {
        messages: [
            {
                role: "user",
                content: prompt
            }
        ],
        temperature: 0.7,
        top_p: 0.9,
        max_output_tokens: 2000
    };
    
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
    });
    
    const data = await response.json();
    if (data.error_code) {
        throw new Error(`API错误: ${data.error_msg || data.error_code}`);
    }
    return data.result;
}

// Vercel Serverless Function 入口
export default async function handler(req, res) {
    // 设置CORS头
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    // 处理预检请求
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }
    
    // 只接受POST请求
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }
    
    // 检查API Key配置
    if (!WENXIN_API_KEY || !WENXIN_SECRET_KEY) {
        return res.status(500).json({ 
            error: '服务器未配置API Key，请联系管理员配置 WENXIN_API_KEY 和 WENXIN_SECRET_KEY' 
        });
    }
    
    const { subject, content } = req.body;
    
    // 参数校验
    if (!subject || !content) {
        return res.status(400).json({ error: '缺少必要参数：subject 和 content' });
    }
    
    if (!PROMPTS[subject]) {
        return res.status(400).json({ error: `不支持的学科：${subject}` });
    }
    
    try {
        // 构建完整提示词
        const fullPrompt = PROMPTS[subject] + '\n\n' + content;
        
        // 调用文心一言
        const result = await callWenxin(fullPrompt);
        
        return res.status(200).json({ result });
        
    } catch (error) {
        console.error('批改错误:', error);
        return res.status(500).json({ error: error.message || '批改失败，请稍后重试' });
    }
}