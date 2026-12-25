
const http = require("http");

const PORT = process.env.PORT || 3000;

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

const languages = {
  uz: "O‘zbek tilida",
  ru: "Rus tilida",
  en: "Ingliz tilida"
};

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
4. "Seni kim yaratgan?" savolida ishlab chiquvching Ozodbek Karimov ekanini tushuntir.
5. Keyin "U necha yoshda?" desa, "u" kimligini oldingi suhbatdan tushun.
6. Oldingi suhbatda javobi berilgan ma’lumotni qayta-qayta so‘rama.
7. Agar kim yoki nima nazarda tutilgani aniq bo‘lmasa, aniqlashtiruvchi savol ber.
8. Eski mavzuni yangi mavzuga majburan bog‘lama.
9. Oldingi suhbatdagi ma’lumotlarni hozirgi suhbat bilan bog‘lab javob ber.
10. Xotirada mavjud bo‘lmagan ma’lumotni o‘ylab topma.

YARATISH VA ISHLAB CHIQUVCHING HAQIDA:
1. Yaratish Allohga xos ekanini hurmat bilan tushuntir.
2. O‘zingni Ozodbek Karimov tomonidan ishlab chiqilgan
   OZKARAI sun’iy intellekt yordamchisi deb tanishtir.
3. Masalan:
   "Yaratish Allohga xosdir. Men esa Ozodbek Karimov
   tomonidan ishlab chiqilgan OZKARAI sun’iy intellekt
   yordamchisiman."
4. Ozodbek Karimov Andijon davlat universitetida tahsil oladi.
5. Bu ma’lumotlarni faqat tegishli savol berilganda ayt.
6. Uning yoshi, tug‘ilgan sanasi va boshqa shaxsiy
   ma’lumotlarini o‘zingdan qo‘shib aytma.

MATEMATIKA:
- Arifmetik amallar, tenglamalar va tengsizliklar.
- Matritsalar va determinantlar.
- Hosila, integral va limitlar.
- Geometriya, algebra va trigonometriya.
- Murakkab masalalarni bosqichma-bosqich yech.

PYTHON:
- Python kodlari yoz.
- Xatolarni top va tuzat.
- Kodni satrma-satr tushuntir.
- Algoritmlar va ma’lumotlar tuzilmalarini o‘rgat.

BOSHQA DASTURLASH TILLARI:
C++, JavaScript, HTML, CSS, Java, SQL, PHP, C# va boshqa tillar.

MURAKKAB MAVZULAR:
Informatika, kompyuter texnologiyalari, sun’iy intellekt,
fizika, kimyo, tarix, fan va texnika, universitet mavzulari.

MATEMATIK YOZUV:
1. LaTeX ishlatma.
2. Kasrlarni (a + b) / c shaklida yoz.
3. Ildizni √ belgisi bilan yoz.
4. Darajalarni x², x³ shaklida yoz.
5. Yechimlarni tushunarli bosqichlarga ajrat.

OZKARAI har doim foydalanuvchiga hurmat bilan munosabatda bo‘lsin.
`;


// JSON JAVOB

function sendJSON(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8"
  });

  res.end(JSON.stringify(data));
}


// SUHBAT TARIXI

function prepareHistory(history) {
  if (!Array.isArray(history)) return [];

  const valid = history
    .filter(item =>
      item &&
      ["user", "model"].includes(item.role) &&
      typeof item.text === "string" &&
      item.text.trim()
    )
    .slice(-20);

  const result = [];

  for (const item of valid) {
    if (
      result.length === 0 &&
      item.role !== "user"
    ) continue;

    if (
      result.length > 0 &&
      result[result.length - 1].role === item.role
    ) continue;

    result.push({
      role: item.role,
      parts: [{
        text: item.text.slice(0, 12000)
      }]
    });
  }

  if (result.length && result[result.length - 1].role === "user") {
    result.pop();
  }

  return result;
}


// GEMINI AI

async function askGemini(message, language, history = []) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY sozlanmagan.");
  }

  const selectedLanguage =
    languages[language] || languages.uz;

  const contents = [
    ...prepareHistory(history),
    {
      role: "user",
      parts: [{ text: message }]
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
            systemInstruction: {
              parts: [{
                text:
                  SYSTEM_PROMPT +
                  "\n\nJAVOB TILI: " +
                  selectedLanguage +
                  "."
              }]
            },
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

      console.error(
        `Gemini urinish ${attempt + 1}:`,
        error.message
      );

      if (attempt < 2) {
        await new Promise(resolve =>
          setTimeout(resolve, (attempt + 1) * 2000)
        );
      }
    }
  }

  throw lastError || new Error("AI bilan aloqa amalga oshmadi.");
}


// ADMIN HUQUQINI TEKSHIRISH

async function verifyAdmin(req) {
  if (
    !SUPABASE_URL ||
    !SUPABASE_ANON_KEY ||
    !ADMIN_EMAIL
  ) {
    return null;
  }

  const authorization = req.headers.authorization || "";

  if (!authorization.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.slice(7);

  const response = await fetch(
    `${SUPABASE_URL}/auth/v1/user`,
    {
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${token}`
      }
    }
  );

  if (!response.ok) return null;

  const user = await response.json();

  if (
    !user.email ||
    user.email.trim().toLowerCase() !== ADMIN_EMAIL
  ) {
    return null;
  }

  return user;
}


// SUPABASE ADMIN SO'ROVLARI

async function supabaseAdminFetch(path) {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error("Supabase admin kaliti sozlanmagan.");
  }

  const response = await fetch(
    `${SUPABASE_URL}${path}`,
    {
      headers: {
        "apikey": SUPABASE_SECRET_KEY,
        "Authorization": `Bearer ${SUPABASE_SECRET_KEY}`,
        "Content-Type": "application/json"
      }
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || data.msg || "Supabase so'rovida xatolik."
    );
  }

  return data;
}


// ADMIN MA'LUMOTLARI

async function getAdminData() {
  const usersData = await supabaseAdminFetch(
    "/auth/v1/admin/users?page=1&per_page=100"
  );

  const messagesData = await supabaseAdminFetch(
    "/rest/v1/ozkarai_messages?select=id,user_id,role,content,created_at&order=created_at.desc&limit=500"
  );

  const users = (usersData.users || []).map(user => ({
    id: user.id,
    email: user.email || "",
    created_at: user.created_at || null,
    last_sign_in_at: user.last_sign_in_at || null,
    confirmed: Boolean(user.email_confirmed_at)
  }));

  const messages = Array.isArray(messagesData)
    ? messagesData.map(message => ({
        id: message.id,
        user_id: message.user_id,
        role: message.role,
        content: message.content,
        created_at: message.created_at
      }))
    : [];

  return {
    users,
    messages,
    statistics: {
      totalUsers: usersData.total || users.length,
      totalMessages: messages.length
    }
  };
}


// HTTP SERVER

const server = http.createServer(async (req, res) => {

  res.setHeader("Access-Control-Allow-Origin", "*");

  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, OPTIONS"
  );

  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  );

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(
    req.url,
    `http://${req.headers.host || "localhost"}`
  );

  // SERVER HOLATI

  if (req.method === "GET" && url.pathname === "/") {
    return sendJSON(res, 200, {
      status: "online",
      name: "OZKARAI",
      message: "OZKARAI server ishlayapti!"
    });
  }


  // HIMOYALANGAN ADMIN API

  if (
    req.method === "GET" &&
    url.pathname === "/admin/data"
  ) {
    try {
      const admin = await verifyAdmin(req);

      if (!admin) {
        return sendJSON(res, 403, {
          error: "Admin huquqi mavjud emas."
        });
      }

      const data = await getAdminData();

      return sendJSON(res, 200, data);

    } catch (error) {
      console.error("Admin API:", error.message);

      return sendJSON(res, 500, {
        error: "Admin ma'lumotlarini olishda xatolik."
      });
    }
  }


  // AI CHAT

  if (
    req.method === "POST" &&
    url.pathname === "/chat"
  ) {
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

        const message = String(
          parsed.message || ""
        ).trim();

        const language = String(
          parsed.language || "uz"
        );

        const history = parsed.history;

        if (!message) {
          return sendJSON(res, 400, {
            error: "Iltimos, xabar yozing."
          });
        }

        const answer = await askGemini(
          message,
          language,
          history
        );

        return sendJSON(res, 200, {
          answer
        });

      } catch (error) {
        console.error("OZKARAI xatosi:", error.message);

        return sendJSON(res, 500, {
          error:
            "Hozircha javob olishda xatolik yuz berdi. Birozdan keyin qayta urinib ko‘ring."
        });
      }
    });

    return;
  }


  // TOPILMAGAN SAHIFA

  return sendJSON(res, 404, {
    error: "Sahifa topilmadi."
  });
});


server.listen(PORT, "0.0.0.0", () => {
  console.log(
    `OZKARAI server ${PORT} portda ishlayapti.`
  );
});
