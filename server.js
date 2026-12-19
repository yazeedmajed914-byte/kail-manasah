const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ضع مفتاح Google AI Studio هنا أو في متغيرات البيئة GEMINI_API_KEY
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'ضع_مفتاح_GEMINI_API_هنا';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname)));

// قاعدة بيانات في الذاكرة (محفوظ فيها مدرسة كيوب افتراضياً)
const schools = {
  '21222': {
    code: '21222',
    name: 'مدرسة كيوب',
    adminName: 'الإدارة العامة',
    createdAt: new Date().toISOString(),
    assignments: [
      {
        id: 'asg-1',
        title: 'واجب الرياضيات: المعادلات الخطية',
        subject: 'الرياضيات',
        dueDate: '2026-12-25',
        description: 'حل التمارين من 1 إلى 5 في الفصل الثاني وإرفاق الخطوات.',
        status: 'قيد التسليم',
        submissions: []
      },
      {
        id: 'asg-2',
        title: 'بحث قصير عن الخلية النباتية',
        subject: 'العلوم',
        dueDate: '2026-12-28',
        description: 'اكتب ملخصاً من صفحتين يوضح أجزاء الخلية ووظائفها.',
        status: 'قيد التسليم',
        submissions: []
      }
    ],
    quizzes: [
      {
        id: 'qz-1',
        title: 'اختبار قصير: أساسيات البرمجة',
        subject: 'الحاسب الآلي',
        duration: '15 دقيقة',
        questions: [
          {
            q: 'أي لغة تُستخدم عادةً لتنسيق صفحات الويب؟',
            options: ['CSS', 'SQL', 'Python', 'C++'],
            answer: 0
          },
          {
            q: 'ما هو الرمز المستخدم لتعليق سطر واحد في JavaScript؟',
            options: ['#', '//', '<!--', '--'],
            answer: 1
          },
          {
            q: 'أي بروتوكول يُستخدم لتصفح المواقع بشكل آمن؟',
            options: ['FTP', 'HTTP', 'HTTPS', 'SMTP'],
            answer: 2
          }
        ]
      }
    ],
    discussions: [
      {
        id: 'disc-1',
        title: 'أفضل طرق المذاكرة قبل الاختبارات',
        author: 'الإدارة العامة',
        role: 'مدير',
        createdAt: 'منذ ساعة',
        messages: [
          {
            sender: 'الإدارة العامة',
            role: 'مدير',
            text: 'أهلاً بكم في غرف النقاش الخاصة بمدرسة كيوب! شاركونا نصائحكم لتنظيم الوقت.',
            time: '08:00 م'
          }
        ]
      }
    ]
  }
};

function generateSchoolCode() {
  let code;
  do {
    code = String(Math.floor(10000 + Math.random() * 90000));
  } while (schools[code]);
  return code;
}

// التحقق من رمز المدرسة وتسجيل الدخول
app.post('/api/login', (req, res) => {
  const { schoolCode, name, role } = req.body;
  const code = String(schoolCode || '').trim();
  const school = schools[code];

  if (!school) {
    return res.status(404).json({ error: 'رمز المدرسة غير صحيح. جرب الرمز المحفوظ: 21222' });
  }

  res.json({
    school: { code: school.code, name: school.name },
    user: {
      name: (name || 'مستخدم').trim(),
      role: role || 'طالب'
    }
  });
});

// إنشاء مدرسة جديدة وتوليد رمز لها
app.post('/api/schools/create', (req, res) => {
  const { schoolName, adminName } = req.body;
  if (!schoolName || !adminName) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المدرسة واسم المدير.' });
  }

  const code = generateSchoolCode();
  schools[code] = {
    code,
    name: schoolName.trim(),
    adminName: adminName.trim(),
    createdAt: new Date().toISOString(),
    assignments: [],
    quizzes: [],
    discussions: [
      {
        id: 'disc-' + Date.now(),
        title: 'الترحيب بأعضاء ' + schoolName.trim(),
        author: adminName.trim(),
        role: 'مدير',
        createdAt: 'الآن',
        messages: [
          {
            sender: adminName.trim(),
            role: 'مدير',
            text: `مرحباً بالجميع في ${schoolName.trim()}! رمز المدرسة هو ${code}.`,
            time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
          }
        ]
      }
    ]
  };

  res.json({
    school: { code, name: schools[code].name },
    user: { name: adminName.trim(), role: 'مدير' }
  });
});

// جلب بيانات المدرسة
app.get('/api/school/:code', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });
  res.json(school);
});

// إضافة واجب
app.post('/api/school/:code/assignments', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });

  const { title, subject, dueDate, description } = req.body;
  const item = {
    id: 'asg-' + Date.now(),
    title,
    subject,
    dueDate,
    description,
    status: 'قيد التسليم',
    submissions: []
  };
  school.assignments.unshift(item);
  res.json(item);
});

// تسليم واجب
app.post('/api/school/:code/assignments/:id/submit', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });

  const asg = school.assignments.find(a => a.id === req.params.id);
  if (!asg) return res.status(404).json({ error: 'الواجب غير موجود' });

  const { studentName, answer } = req.body;
  asg.submissions.push({
    studentName,
    answer,
    submittedAt: new Date().toLocaleString('ar-SA')
  });
  res.json({ ok: true, assignment: asg });
});

// إضافة اختبار
app.post('/api/school/:code/quizzes', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });

  const { title, subject, duration, questions } = req.body;
  const quiz = {
    id: 'qz-' + Date.now(),
    title,
    subject,
    duration: duration || '15 دقيقة',
    questions: questions || []
  };
  school.quizzes.unshift(quiz);
  res.json(quiz);
});

// إنشاء غرفة نقاش
app.post('/api/school/:code/discussions', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });

  const { title, author, role, firstMessage } = req.body;
  const disc = {
    id: 'disc-' + Date.now(),
    title,
    author,
    role,
    createdAt: 'الآن',
    messages: firstMessage
      ? [{
          sender: author,
          role,
          text: firstMessage,
          time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
        }]
      : []
  };
  school.discussions.unshift(disc);
  res.json(disc);
});

// إرسال رسالة في غرفة نقاش
app.post('/api/school/:code/discussions/:id/messages', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });

  const disc = school.discussions.find(d => d.id === req.params.id);
  if (!disc) return res.status(404).json({ error: 'الغرفة غير موجودة' });

  const { sender, role, text } = req.body;
  const msg = {
    sender,
    role,
    text,
    time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
  };
  disc.messages.push(msg);
  res.json(msg);
});

// كايل AI عبر Gemini API
app.post('/api/kyle-ai', async (req, res) => {
  const { message, history = [], schoolName = 'مدرسة كيوب' } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'الرسالة فارغة.' });
  }

  if (!GEMINI_API_KEY || GEMINI_API_KEY === 'ضع_مفتاح_GEMINI_API_هنا') {
    return res.status(500).json({
      error: 'لم يتم ضبط مفتاح GEMINI_API_KEY في server.js أو متغيرات البيئة.'
    });
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    const contents = [
      ...history.slice(-8).map(h => ({
        role: h.role === 'user' ? 'user' : 'model',
        parts: [{ text: h.text }]
      })),
      {
        role: 'user',
        parts: [{ text: message }]
      }
    ];

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          parts: [
            {
              text: `أنت "كايل AI" (Kyle AI)، المساعد التعليمي الذكي داخل منصة "${schoolName}" التعليمية الشبيهة بكلاسيرا. تحدث باللغة العربية بأسلوب ودود وواضح ومختصر، وساعد الطلاب والمعلمين والمدراء في حل الواجبات وشرح الدروس وتلخيص المواد وكتابة أسئلة الاختبارات.`
            }
          ]
        },
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1024
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || 'حدث خطأ أثناء الاتصال بـ Gemini API.'
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'لم أتمكن من توليد إجابة حالياً، حاول مرة أخرى.';

    res.json({ reply });
  } catch (err) {
    res.status(500).json({ error: 'تعذر الاتصال بخادم Gemini API: ' + err.message });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`المنصة تعمل الآن على: http://localhost:${PORT}`);
  console.log(`رمز المدرسة الافتراضي: 21222 (مدرسة كيوب)`);
});
