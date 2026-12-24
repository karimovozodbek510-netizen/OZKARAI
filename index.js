
const http = require("http");

const server = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    if (req.url === "/chat" && req.method === "POST") {
        let body = "";

        req.on("data", chunk => body += chunk);

        req.on("end", async () => {
            try {
                const { message, language } = JSON.parse(body);

                const languages = {
                    uz: "o‘zbek tilida",
                    ru: "rus tilida",
                    en: "ingliz tilida"
                };

                const selectedLanguage = languages[language] || languages.uz;

                const prompt = `
Sen OZKARAI nomli aqlli AI yordamchisan.
Foydalanuvchiga faqat ${selectedLanguage} javob ber.
Javoblaring tushunarli, foydali va samimiy bo‘lsin.

Foydalanuvchi savoli: ${message}
`;

                const response = await fetch(
                    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "x-goog-api-key": process.env.GEMINI_API_KEY
                        },
                        body: JSON.stringify({
                            contents: [{
                                parts: [{ text: prompt }]
                            }]
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error?.message || "AI xatosi");
                }

                const answer =
                    data.candidates?.[0]?.content?.parts?.[0]?.text ||
                    "Javob topilmadi.";

                res.writeHead(200, {
                    "Content-Type": "application/json; charset=utf-8"
                });

                res.end(JSON.stringify({ answer }));

            } catch (error) {
                res.writeHead(500, {
                    "Content-Type": "application/json; charset=utf-8"
                });

                res.end(JSON.stringify({ error: error.message }));
            }
        });

        return;
    }

    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("OZKARAI server ishlayapti!");
});

server.listen(process.env.PORT || 3000, "0.0.0.0", () => {
    console.log("OZKARAI server ishga tushdi!");
});
