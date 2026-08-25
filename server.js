const express = require('express');
const path = require('path');
const TelegramBot = require('node-telegram-bot-api');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const activeBots = new Map();

app.post('/api/deploy', async (req, res) => {
    const { botName, systemPrompt, telegramToken, geminiKey } = req.body;

    if (!telegramToken || !geminiKey) {
        return res.status(400).json({ success: false, message: 'টেলিগ্রাম টোকেন এবং জেমিনি API Key নিশ্চিত করুন!' });
    }

    try {
        if (activeBots.has(telegramToken)) {
            try { activeBots.get(telegramToken).stopPolling(); } catch(e){}
        }

        const bot = new TelegramBot(telegramToken, { polling: true });
        const genAI = new GoogleGenerativeAI(geminiKey);
        const model = genAI.getGenerativeModel({ 
            model: "gemini-1.5-flash",
            systemInstruction: `তোমার নাম '${botName}'। তোমার দায়িত্ব: ${systemPrompt}`
        });

        bot.onText(/\/start/, (msg) => {
            bot.sendMessage(msg.chat.id, `সালাম! আমি '${botName}'। আপনাকে কীভাবে সাহায্য করতে পারি?`);
        });

        bot.on('message', async (msg) => {
            if (msg.text && !msg.text.startsWith('/')) {
                try {
                    bot.sendChatAction(msg.chat.id, 'typing');
                    const result = await model.generateContent(msg.text);
                    const response = await result.response;
                    bot.sendMessage(msg.chat.id, response.text());
                } catch (err) {
                    bot.sendMessage(msg.chat.id, "দুঃখিত, উত্তর দেওয়া সম্ভব হয়নি। API Key ঠিক আছে কি না পরখ করুন।");
                }
            }
        });

        activeBots.set(telegramToken, bot);
        res.json({ success: true, message: `অভিনন্দন! '${botName}' সাথে সাথে একটিভ হয়ে গেছে। টেলিগ্রামে পরীক্ষা করুন!` });

    } catch (error) {
        res.status(500).json({ success: false, message: 'ত্রুটি: ' + error.message });
    }
});

app.listen(PORT, () => console.log(`সার্ভার রানিং: http://localhost:${PORT}`));
