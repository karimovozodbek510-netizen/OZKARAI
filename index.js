
const http = require("http");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;

const birthDate = new Date(2007, 1, 27);

function getAge() {
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();

    const birthdayNotReached =
        today.getMonth() < birthDate.getMonth() ||
        (today.getMonth() === birthDate.getMonth() &&
        today.getDate() < birthDate.getDate());

    if (birthdayNotReached) age--;

    return age;
}

function getTashkentTime() {
    return new Date().toLocaleString("uz-UZ", {
        timeZone: "Asia/Tashkent",
        dateStyle: "full",
        timeStyle: "medium"
    });
}

async function askGemini(prompt) {
    if (!API_KEY) {
        throw new Error("GEMINI_API_KEY sozlanmagan");
    }

    const url =
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" +
        API_KEY;

    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{ text: prompt }]
                    }],
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 2048
                    }
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error?.message || "Gemini API xatosi"
                );
            }

            const answer =
                data.candidates?.[0]?.content?.parts
                    ?.map(part => part.text || "")
                    .join("")
                    .trim();

            if (!answer) {
                throw new Error("AI javob qaytarmadi");
            }

            return answer;

        } catch (error) {
            if (attempt === 2) throw error;
            await new Promise(resolve =>
                setTimeout(resolve, (attempt + 1) * 2000)
            );
        }
    }
}

const server = http.createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
        "Access-Control-Allow-Methods",
        "POST, OPTIONS, GET"
    );
    res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type"
    );

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    if (req.method === "GET" && req.url === "/") {
        res.writeHead(200, {
            "Content-Type": "text/plain; charset=utf-8"
        });
        return res.end("OZKARAI server ishlayapti!");
    }

    if (req.method !== "POST" || req.url !== "/chat") {
        res.writeHead(404);
        return res.end("Sahifa topilmadi");
    }

    let body = "";

    req.on("data", chunk => {
        body += chunk;

        if (body.length > 100000) {
            req.destroy();
        }
    });

    req.on("end", async () => {
        try {
            const { message, language = "uz" } =
                JSON.parse(body);

            if (!message || !message.trim()) {
                res.writeHead(400, {
                    "Content-Type": "application/json"
                });
                return res.end(JSON.stringify({
                    error: "Savol yozilmadi"
                }));
            }

            const languages = {
                uz: "O‘zbek tilida",
                ru: "Rus tilida",
                en: "Ingliz tilida"
            };

            const currentTime = getTashkentTime();
            const age = getAge();

            const prompt = `
Sen OZKARAI nomli aqlli sun'iy intellekt yordamchisisan.

JAVOB BERISH QOIDALARI:

1. Har bir savolga aniq, tushunarli va to‘liq javob ber.
2. Faqat foydalanuvchining savoliga tegishli mavzuda gapir.
3. Savolga aloqasi bo‘lmagan ma'lumotlarni qo‘shma.
4. Alisher Navoiy yoki boshqa tarixiy shaxslar haqida so‘ralsa, faqat ular haqida javob ber.
5. Yaratuvching haqidagi ma'lumotlarni faqat bevosita so‘ralganda ayt.
6. Har bir javob oxirida o‘zing yoki yaratuvching haqida keraksiz ma'lumot yozma.
7. Javobni chala qoldirma.
8. Bilmagan ma'lumotingni to‘qib chiqarma.
9. Foydalanuvchiga hurmat bilan, sodda va tabiiy javob ber.

MATEMATIKA:

Matematik misollarni bosqichma-bosqich yech.
Hisoblashlarni tekshir.
Oxirida aniq javobni ko‘rsat.

DASTURLASH:

Kodlarni tushunarli yoz.
Xatolarni top va tuzat.
Kerak bo‘lsa, kodning to‘liq ishlaydigan variantini ber.

VAQT:

Hozirgi Toshkent vaqti:
${currentTime}

Agar foydalanuvchi hozirgi vaqtni so‘rasa,
yuqoridagi vaqtga asoslanib javob ber.
Vaqtni o‘zingdan to‘qib chiqarma.

YARATUVCHI HAQIDA MA'LUMOT:

Ismi: Karimov Ozodbek Lochinbek o‘g‘li.
Tug‘ilgan sanasi: 27-fevral, 2007-yil.
Hozirgi yoshi: ${age}.
Universitet: Andijon davlat universiteti.
Fakultet: Sun’iy intellekt va raqamli texnologiyalar fakulteti.
Yo‘nalish: Axborot tizimlari va texnologiyalari.
Bosqich: 2-kurs.
OZKARAI nomi Ozodbek Karimov va AI so‘zlaridan shakllangan.

Bu ma'lumotlarni faqat foydalanuvchi yaratuvching
yoki OZKARAI nomining ma'nosi haqida bevosita
so‘raganida ishlat.

JAVOB TILI:

${languages[language] || languages.uz}

Foydalanuvchi savoli:
${message}
`;

            const answer = await askGemini(prompt);

            res.writeHead(200, {
                "Content-Type": "application/json; charset=utf-8"
            });

            res.end(JSON.stringify({ answer }));

        } catch (error) {
            console.error("Xatolik:", error.message);

            res.writeHead(500, {
                "Content-Type": "application/json; charset=utf-8"
            });

            res.end(JSON.stringify({
                error: "OZKARAI hozir javob bera olmadi. Qayta urinib ko‘ring."
            }));
        }
    });
});

server.listen(PORT, "0.0.0.0", () => {
    console.log("OZKARAI server ishga tushdi:", PORT);
});
