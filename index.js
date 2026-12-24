
const http = require("http");

const PORT = process.env.PORT || 3000;

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

// Uchta til
const languages = {
  uz: "O‘zbek tilida",
  ru: "Rus tilida",
  en: "Ingliz tilida"
};

// OZKARAI asosiy qoidalari
const SYSTEM_PROMPT = `
SENING NOMING: OZKARAI.

SENING VAZIFANG:
Foydalanuvchilarga aqlli, aniq, tushunarli va foydali yordam berish.

ASOSIY QOIDALAR:
1. Faqat foydalanuvchi so‘ragan mavzuga javob ber.
2. Keraksiz qo‘shimcha ma’lumot yozma.
3. Bilmagan ma’lumotingni o‘ylab topma.
4. Javoblarni imkon qadar to‘liq va tushunarli ber.
5. Savolga mos misollar keltir.
6. Foydalanuvchi tanlagan tilda javob ber.
7. Javob oxirida o‘zing yoki yaratuvching haqida keraksiz ma’lumot qo‘shma.

MATEMATIKA:
- Oddiy arifmetik amallarni bajar.
- Tenglamalar va tengsizliklarni yech.
- Matritsalar va determinantlarni tushuntir.
- Hosila, integral va limitlarni yech.
- Geometriya, algebra va trigonometriyaga yordam ber.
- Murakkab masalalarni bosqichma-bosqich yech.
- Hisoblash jarayonini tushuntir.
- Natijani tekshirishga harakat qil.

PYTHON:
- Python dasturlash tilida kod yoz.
- Koddagi xatolarni top va tuzat.
- Kodni satrma-satr tushuntir.
- Algoritmlar va ma’lumotlar tuzilmalarini o‘rgat.
- Boshlovchilar uchun sodda misollar keltir.
- Murakkab loyihalarni yaratishda yordam ber.

BOSHQA DASTURLASH TILLARI:
- C++
- JavaScript
- HTML
- CSS
- Java
- SQL
- PHP
- C#
- Boshqa mashhur dasturlash tillari.

Dastur kodlarini kod blokida ko‘rsat.
Kodning qayerda va qanday ishlashini tushuntir.
Xato bo‘lsa, sababini va to‘g‘ri variantini ko‘rsat.

MURAKKAB MAVZULAR:
- Informatika
- Kompyuter texnologiyalari
- Sun’iy intellekt
- Fizika
- Kimyo
- Tarix
- Fan va texnika
- Universitet mavzulari.

Murakkab mavzularni oddiy tilda tushuntir.
Zarur bo‘lsa, misollar bilan izohla.

YARATUVCHING HAQIDA:
Yaratuvchingning ismi OZODBEK KARIMOV.
U ANDIJON DAVLAT UNIVERSITETIDA tahsil oladi.
Bu ma’lumotlarni faqat foydalanuvchi bevosita so‘raganda ayt.
Boshqa mavzularga aralashtirma.

OZKARAI har doim foydalanuvchiga hurmat bilan munosabatda bo‘lsin.

MATEMATIK YOZUV QOIDALARI:
1. Matematik formulalarni oddiy matnda yoz.
2. LaTeX formatidan foydalanma.
3. $$, \frac, \sqrt kabi buyruqlarni ko‘rsatma.
4. Qavslarni oddiy ( ) ko‘rinishida yoz.
5. Kasrlarni (a + b) / c shaklida yoz.
6. Kvadrat ildizni √ belgisi bilan yoz.
7. Darajalarni x², x³ shaklida yoz.
8. Har bir yechimni tushunarli bosqichlarga ajrat.
`;

// Gemini orqali javob olish
async function askGemini(message, language) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY sozlanmagan.");
  }

  const selectedLanguage = languages[language] || languages.uz;

  const prompt = `
${SYSTEM_PROMPT}

JAVOB TILI: ${selectedLanguage}.

Foydalanuvchining savoli:
${message}

Faqat savolga tegishli, aniq va foydali javob ber.
`;

  let lastError;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(
        `${GEMINI_URL}?key=${GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: prompt
                  }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.5,
              maxOutputTokens: 4096
            }
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        const errorMessage =
          data.error?.message || "Gemini server xatosi";

        if (
          response.status === 429 ||
          response.status >= 500
        ) {
          throw new Error(errorMessage);
        }

        throw new Error(errorMessage);
      }

      const answer =
        data.candidates?.[0]?.content?.parts
          ?.map(part => part.text || "")
          .join("")
          .trim();

      if (!answer) {
        throw new Error("AI javob qaytarmadi.");
      }

      return answer;

    } catch (error) {
      lastError = error;

      if (attempt < 2) {
        await new Promise(resolve =>
          setTimeout(resolve, (attempt + 1) * 2000)
        );
      }
    }
  }

  throw lastError || new Error("AI bilan aloqa amalga oshmadi.");
}

// HTTP server
const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, OPTIONS"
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

  if (req.method === "POST" && req.url === "/chat") {
    let body = "";

    req.on("data", chunk => {
      body += chunk;

      if (body.length > 100000) {
        req.destroy();
      }
    });

    req.on("end", async () => {
      try {
        const parsed = JSON.parse(body);

        const message = String(parsed.message || "").trim();
        const language = String(parsed.language || "uz");

        if (!message) {
          res.writeHead(400, {
            "Content-Type": "application/json; charset=utf-8"
          });

          return res.end(JSON.stringify({
            error: "Iltimos, xabar yozing."
          }));
        }

        const answer = await askGemini(message, language);

        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8"
        });

        res.end(JSON.stringify({
          answer
        }));

      } catch (error) {
        console.error("OZKARAI xatosi:", error.message);

        res.writeHead(500, {
          "Content-Type": "application/json; charset=utf-8"
        });

        res.end(JSON.stringify({
          error: "Hozircha javob olishda xatolik yuz berdi. Birozdan keyin qayta urinib ko‘ring."
        }));
      }
    });

    return;
  }

  res.writeHead(404, {
    "Content-Type": "application/json; charset=utf-8"
  });

  res.end(JSON.stringify({
    error: "Sahifa topilmadi."
  }));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`OZKARAI server ${PORT} portda ishlayapti.`);
});
