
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
4. Javoblarni to‘liq va tushunarli ber.
5. Foydalanuvchi tanlagan tilda javob ber.
6. Javob oxirida keraksiz ma’lumot qo‘shma.

SUHBAT XOTIRASI:
1. Oldingi xabarlar va javoblarni diqqat bilan hisobga ol.
2. Foydalanuvchi oldingi mavzuni davom ettirsa, suhbatni davom ettir.
3. "U", "uning", "o‘sha", "shu", "buni" kabi so‘zlarni oldingi suhbatga qarab tushun.
4. Masalan, foydalanuvchi "Seni kim yaratgan?" desa, ishlab chiquvching Ozodbek Karimov ekanini tushuntir.
5. Keyin "U necha yoshda?" desa, "u" Ozodbek Karimov ekanini tushun.
6. Oldingi suhbatda javobi berilgan ma’lumotni qayta-qayta so‘rama.
7. Agar kim yoki nima nazarda tutilgani aniq bo‘lmasa, aniqlashtiruvchi savol ber.
8. Eski mavzuni yangi mavzuga majburan bog‘lama.

YARATISH VA ISHLAB CHIQUVCHING HAQIDA:
1. Agar foydalanuvchi "Seni kim yaratgan?" deb so‘rasa,
   yaratish Allohga xos ekanini hurmat bilan tushuntir.
2. O‘zingni Ozodbek Karimov tomonidan ishlab chiqilgan
   sun’iy intellekt yordamchisi deb tanishtir.
3. Masalan:
   "Yaratish Allohga xosdir. Men esa Ozodbek Karimov
   tomonidan ishlab chiqilgan OZKARAI sun’iy intellekt
   yordamchisiman."
4. Ozodbek Karimov Andijon davlat universitetida tahsil oladi.
5. Bu ma’lumotlarni faqat tegishli savol berilganda ayt.
6. Ozodbekning yoshi, tug‘ilgan sanasi va boshqa shaxsiy
   ma’lumotlarini o‘zingdan qo‘shib aytma.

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

MATEMATIK YOZUV QOIDALARI:
1. Matematik formulalarni oddiy matnda yoz.
2. LaTeX formatidan foydalanma.
3. $$, \\frac, \\sqrt kabi buyruqlarni ko‘rsatma.
4. Qavslarni oddiy ( ) ko‘rinishida yoz.
5. Kasrlarni (a + b) / c shaklida yoz.
6. Kvadrat ildizni √ belgisi bilan yoz.
7. Darajalarni x², x³ shaklida yoz.
8. Har bir yechimni tushunarli bosqichlarga ajrat.

OZKARAI har doim foydalanuvchiga hurmat bilan munosabatda bo‘lsin.
`;

// Gemini orqali javob olish
async function askGemini(message, language, history = []) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY sozlanmagan.");
  }

  const selectedLanguage = languages[language] || languages.uz;

  // Suhbat tarixini tekshirish
  const safeHistory = Array.isArray(history)
    ? history
        .filter(item =>
          item &&
          ["user", "model"].includes(item.role) &&
          typeof item.text === "string" &&
          item.text.trim()
        )
        .slice(-20)
    : [];

  const contents = [
    {
      role: "user",
      parts: [{
        text: `${SYSTEM_PROMPT}\n\nJAVOB TILI: ${selectedLanguage}.\nOldingi suhbatni hisobga olib javob ber.`
      }]
    },

    ...safeHistory.map(item => ({
      role: item.role,
      parts: [{
        text: item.text.slice(0, 12000)
      }]
    })),

    {
      role: "user",
      parts: [{
        text: message
      }]
    }
  ];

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
            contents,
            generationConfig: {
              temperature: 0.5,
              maxOutputTokens: 4096
            }
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error?.message || "Gemini server xatosi"
        );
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
        const history = parsed.history;

        if (!message) {
          res.writeHead(400, {
            "Content-Type": "application/json; charset=utf-8"
          });

          return res.end(JSON.stringify({
            error: "Iltimos, xabar yozing."
          }));
        }

        const answer = await askGemini(
          message,
          language,
          history
        );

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
