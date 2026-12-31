/**
 * Built-in B1 English practice sets + zero-dependency sample PDF generator
 * so users can immediately practice or test uploading a real PDF file.
 */

export const BUILTIN_READING_DECK = {
  id: 'builtin_b1_reading_01',
  title: 'B1 Reading Comprehension — Đọc hiểu mẫu',
  description: '2 đoạn văn đọc hiểu B1 (8 câu hỏi) với giao diện đọc đoạn văn và chọn đáp án trực quan.',
  source: 'Đọc hiểu mẫu',
  type: 'reading',
  builtin: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  stats: { attempts: 0, bestPercent: null, lastPracticedAt: null },
  questions: [
    {
      id: 'b1_r1_1',
      sourceId: '1',
      number: 1,
      kind: 'reading',
      passageId: 'p_urban_gardens',
      passageTitle: 'Passage 1: Rooftop Gardens in Modern Cities',
      passage:
        'As urban populations continue to grow, green spaces in many big cities have become increasingly scarce. In response, architects and city planners have started transforming empty rooftops into productive gardens and quiet parks.\n\nThese rooftop gardens offer more than just a pleasant view. During hot summer months, the soil and plants absorb sunlight that would otherwise heat up concrete buildings, helping residents reduce their air-conditioning bills by up to twenty percent. They also capture rainwater, which lowers the risk of street flooding after heavy storms.\n\nIn addition to environmental benefits, community rooftop gardens bring neighbors together. Office workers and families often volunteer on weekends to grow herbs, tomatoes, and leafy vegetables, sharing both the harvest and practical gardening tips.',
      sentence: 'What is the main purpose of the passage?',
      options: [
        'To warn readers about the high cost of apartment repairs',
        'To explain the environmental and social benefits of rooftop gardens',
        'To teach beginners how to grow tomatoes indoors',
        'To argue that people should move away from crowded cities',
      ],
      correctIndex: 1,
      hint: 'transforming empty rooftops into productive gardens and quiet parks|In addition to environmental benefits, community rooftop gardens bring neighbors together',
      explanation: 'Đoạn 2 nói về lợi ích môi trường (giảm nhiệt, giữ nước mưa) và đoạn 3 nói về lợi ích cộng đồng của vườn trên mái.',
    },
    {
      id: 'b1_r1_2',
      sourceId: '2',
      number: 2,
      kind: 'reading',
      passageId: 'p_urban_gardens',
      passageTitle: 'Passage 1: Rooftop Gardens in Modern Cities',
      passage:
        'As urban populations continue to grow, green spaces in many big cities have become increasingly scarce. In response, architects and city planners have started transforming empty rooftops into productive gardens and quiet parks.\n\nThese rooftop gardens offer more than just a pleasant view. During hot summer months, the soil and plants absorb sunlight that would otherwise heat up concrete buildings, helping residents reduce their air-conditioning bills by up to twenty percent. They also capture rainwater, which lowers the risk of street flooding after heavy storms.\n\nIn addition to environmental benefits, community rooftop gardens bring neighbors together. Office workers and families often volunteer on weekends to grow herbs, tomatoes, and leafy vegetables, sharing both the harvest and practical gardening tips.',
      sentence: 'According to paragraph 2, how do rooftop gardens help residents save money in summer?',
      options: [
        'By selling fresh herbs to local supermarkets',
        'By producing solar electricity for the whole building',
        'By absorbing sunlight and reducing air-conditioning costs',
        'By lowering monthly water taxes from the city',
      ],
      correctIndex: 2,
      hint: 'the soil and plants absorb sunlight that would otherwise heat up concrete buildings, helping residents reduce their air-conditioning bills by up to twenty percent',
      explanation: 'Đoạn 2 nêu rõ: đất và cây hấp thụ ánh nắng, giúp cư dân giảm tới 20% hóa đơn máy lạnh.',
    },
    {
      id: 'b1_r1_3',
      sourceId: '3',
      number: 3,
      kind: 'reading',
      passageId: 'p_urban_gardens',
      passageTitle: 'Passage 1: Rooftop Gardens in Modern Cities',
      passage:
        'As urban populations continue to grow, green spaces in many big cities have become increasingly scarce. In response, architects and city planners have started transforming empty rooftops into productive gardens and quiet parks.\n\nThese rooftop gardens offer more than just a pleasant view. During hot summer months, the soil and plants absorb sunlight that would otherwise heat up concrete buildings, helping residents reduce their air-conditioning bills by up to twenty percent. They also capture rainwater, which lowers the risk of street flooding after heavy storms.\n\nIn addition to environmental benefits, community rooftop gardens bring neighbors together. Office workers and families often volunteer on weekends to grow herbs, tomatoes, and leafy vegetables, sharing both the harvest and practical gardening tips.',
      sentence: 'The word "scarce" in paragraph 1 is closest in meaning to ____.',
      options: ['expensive', 'rare', 'noisy', 'dangerous'],
      correctIndex: 1,
      hint: 'green spaces in many big cities have become increasingly scarce',
      explanation: '"Scarce" nghĩa là khan hiếm, hiếm có → đồng nghĩa gần nhất với "rare".',
    },
    {
      id: 'b1_r1_4',
      sourceId: '4',
      number: 4,
      kind: 'reading',
      passageId: 'p_urban_gardens',
      passageTitle: 'Passage 1: Rooftop Gardens in Modern Cities',
      passage:
        'As urban populations continue to grow, green spaces in many big cities have become increasingly scarce. In response, architects and city planners have started transforming empty rooftops into productive gardens and quiet parks.\n\nThese rooftop gardens offer more than just a pleasant view. During hot summer months, the soil and plants absorb sunlight that would otherwise heat up concrete buildings, helping residents reduce their air-conditioning bills by up to twenty percent. They also capture rainwater, which lowers the risk of street flooding after heavy storms.\n\nIn addition to environmental benefits, community rooftop gardens bring neighbors together. Office workers and families often volunteer on weekends to grow herbs, tomatoes, and leafy vegetables, sharing both the harvest and practical gardening tips.',
      sentence: 'What do volunteers usually do at community rooftop gardens on weekends?',
      options: [
        'Design new skyscrapers for city planners',
        'Grow vegetables and share both produce and tips',
        'Repair roof leaks after heavy rainstorms',
        'Charge entrance fees to visiting tourists',
      ],
      correctIndex: 1,
      hint: 'volunteer on weekends to grow herbs, tomatoes, and leafy vegetables, sharing both the harvest and practical gardening tips',
      explanation: 'Đoạn 3: họ tình nguyện trồng rau củ vào cuối tuần, chia sẻ nông sản thu hoạch và kinh nghiệm làm vườn.',
    },
    {
      id: 'b1_r2_1',
      sourceId: '5',
      number: 5,
      kind: 'reading',
      passageId: 'p_sleep_learning',
      passageTitle: 'Passage 2: Why Sleep Matters for Language Learners',
      passage:
        'Many students believe that staying up late to memorize long vocabulary lists is the fastest way to prepare for an English test. However, recent neuroscience studies suggest that cutting back on sleep can actually make learning much harder.\n\nWhile we sleep, the human brain does not simply shut down. Instead, it replays newly acquired information and moves important memories from short-term storage into long-term memory. Learners who get seven to eight hours of rest after studying tend to remember new words and grammar rules far more accurately the next morning.\n\nFor better exam performance, teachers recommend spreading study sessions across several shorter days rather than cramming everything into one exhausting night.',
      sentence: 'What is a common mistake mentioned in paragraph 1?',
      options: [
        'Studying vocabulary early in the morning',
        'Staying up late to memorize long word lists',
        'Reading English novels before bed',
        'Practicing speaking with classmates',
      ],
      correctIndex: 1,
      hint: 'staying up late to memorize long vocabulary lists is the fastest way to prepare for an English test. However, recent neuroscience studies suggest that cutting back on sleep can actually make learning much harder',
      explanation: 'Đoạn 1 nêu nhiều học sinh tưởng thức khuya học thuộc danh sách từ dài là nhanh nhất, nhưng thiếu ngủ lại làm việc học khó hơn.',
    },
    {
      id: 'b1_r2_2',
      sourceId: '6',
      number: 6,
      kind: 'reading',
      passageId: 'p_sleep_learning',
      passageTitle: 'Passage 2: Why Sleep Matters for Language Learners',
      passage:
        'Many students believe that staying up late to memorize long vocabulary lists is the fastest way to prepare for an English test. However, recent neuroscience studies suggest that cutting back on sleep can actually make learning much harder.\n\nWhile we sleep, the human brain does not simply shut down. Instead, it replays newly acquired information and moves important memories from short-term storage into long-term memory. Learners who get seven to eight hours of rest after studying tend to remember new words and grammar rules far more accurately the next morning.\n\nFor better exam performance, teachers recommend spreading study sessions across several shorter days rather than cramming everything into one exhausting night.',
      sentence: 'What does the brain do while we are asleep?',
      options: [
        'It stops processing all information completely',
        'It erases grammar rules learned during the day',
        'It replays new information and transfers it to long-term memory',
        'It makes learners forget short-term experiences immediately',
      ],
      correctIndex: 2,
      hint: 'it replays newly acquired information and moves important memories from short-term storage into long-term memory',
      explanation: 'Đoạn 2: não bộ phát lại thông tin mới học và chuyển từ trí nhớ ngắn hạn sang trí nhớ dài hạn.',
    },
    {
      id: 'b1_r2_3',
      sourceId: '7',
      number: 7,
      kind: 'reading',
      passageId: 'p_sleep_learning',
      passageTitle: 'Passage 2: Why Sleep Matters for Language Learners',
      passage:
        'Many students believe that staying up late to memorize long vocabulary lists is the fastest way to prepare for an English test. However, recent neuroscience studies suggest that cutting back on sleep can actually make learning much harder.\n\nWhile we sleep, the human brain does not simply shut down. Instead, it replays newly acquired information and moves important memories from short-term storage into long-term memory. Learners who get seven to eight hours of rest after studying tend to remember new words and grammar rules far more accurately the next morning.\n\nFor better exam performance, teachers recommend spreading study sessions across several shorter days rather than cramming everything into one exhausting night.',
      sentence: 'The word "it" in paragraph 2 refers to ____.',
      options: ['the exam', 'the human brain', 'a vocabulary list', 'short-term storage'],
      correctIndex: 1,
      hint: 'the human brain does not simply shut down. Instead, it replays newly acquired information',
      explanation: 'Câu trước là "the human brain does not simply shut down", nên đại từ "it" ở câu sau thay cho "the human brain".',
    },
    {
      id: 'b1_r2_4',
      sourceId: '8',
      number: 8,
      kind: 'reading',
      passageId: 'p_sleep_learning',
      passageTitle: 'Passage 2: Why Sleep Matters for Language Learners',
      passage:
        'Many students believe that staying up late to memorize long vocabulary lists is the fastest way to prepare for an English test. However, recent neuroscience studies suggest that cutting back on sleep can actually make learning much harder.\n\nWhile we sleep, the human brain does not simply shut down. Instead, it replays newly acquired information and moves important memories from short-term storage into long-term memory. Learners who get seven to eight hours of rest after studying tend to remember new words and grammar rules far more accurately the next morning.\n\nFor better exam performance, teachers recommend spreading study sessions across several shorter days rather than cramming everything into one exhausting night.',
      sentence: 'What do teachers advise students to do before an exam?',
      options: [
        'Cram all the material into one final night',
        'Sleep fewer than five hours before test day',
        'Spread study sessions across multiple shorter days',
        'Avoid reviewing grammar rules completely',
      ],
      correctIndex: 2,
      hint: 'teachers recommend spreading study sessions across several shorter days rather than cramming everything into one exhausting night',
      explanation: 'Đoạn 3: giáo viên khuyên nên chia nhỏ buổi học qua nhiều ngày thay vì học nhồi nhét trong một đêm.',
    },
  ],
};

export const BUILTIN_DECKS = [
  {
    id: 'builtin_b1_grammar_01',
    title: 'B1 Grammar & Vocabulary — Nền tảng',
    description: '10 câu trắc nghiệm điền từ trọng tâm trình độ B1 (thì, giới từ, mệnh đề quan hệ, từ nối).',
    source: 'Mẫu sẵn có',
    builtin: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    stats: { attempts: 0, bestPercent: null, lastPracticedAt: null },
    questions: [
      {
        id: 'b1_g1',
        number: 1,
        sentence: 'If I _____ enough time tomorrow, I will help you revise for the B1 exam.',
        options: ['have', 'had', 'will have', 'having'],
        correctIndex: 0,
        explanation: 'Câu điều kiện loại 1 diễn tả khả năng có thật ở tương lai: If + S + V(hiện tại đơn), S + will + V.',
      },
      {
        id: 'b1_g2',
        number: 2,
        sentence: 'She has been working at this international company _____ 2021.',
        options: ['for', 'since', 'during', 'from'],
        correctIndex: 1,
        explanation: 'Dùng "since" trước một mốc thời gian cụ thể (2021) trong thì hiện tại hoàn thành tiếp diễn.',
      },
      {
        id: 'b1_g3',
        number: 3,
        sentence: 'The café _____ we met last weekend has just renovated its entire second floor.',
        options: ['which', 'who', 'where', 'what'],
        correctIndex: 2,
        explanation: 'Dùng trạng từ quan hệ "where" để thay thế cho cụm chỉ nơi chốn ("at the café").',
      },
      {
        id: 'b1_g4',
        number: 4,
        sentence: 'Despite _____ very tired after the long flight, he attended the evening meeting.',
        options: ['he was', 'was', 'be', 'being'],
        correctIndex: 3,
        explanation: 'Sau giới từ "Despite" dùng danh từ hoặc V-ing (gerund), không dùng mệnh đề S + V.',
      },
      {
        id: 'b1_g5',
        number: 5,
        sentence: 'Could you please turn _____ the volume? I am trying to focus on my reading.',
        options: ['down', 'over', 'into', 'out'],
        correctIndex: 0,
        explanation: 'Cụm động từ "turn down" có nghĩa là giảm nhỏ (âm lượng, nhiệt độ) hoặc từ chối.',
      },
      {
        id: 'b1_g6',
        number: 6,
        sentence: 'By the time we arrived at the station, the express train _____ already left.',
        options: ['has', 'had', 'was', 'would'],
        correctIndex: 1,
        explanation: 'Hành động xảy ra trước một mốc thời gian trong quá khứ dùng thì quá khứ hoàn thành (had + V3/ed).',
      },
      {
        id: 'b1_g7',
        number: 7,
        sentence: 'Learning a second language requires patience, consistency, and regular _____.',
        options: ['practical', 'practise', 'practice', 'practically'],
        correctIndex: 2,
        explanation: 'Cần một danh từ song song với "patience" và "consistency" → dùng danh từ "practice".',
      },
      {
        id: 'b1_g8',
        number: 8,
        sentence: 'I am really looking forward to _____ from you about the scholarship results.',
        options: ['hear', 'heard', 'be hearing', 'hearing'],
        correctIndex: 3,
        explanation: 'Cấu trúc "look forward to + V-ing": mong đợi điều gì đó.',
      },
      {
        id: 'b1_g9',
        number: 9,
        sentence: 'The report must _____ before Friday afternoon so the manager can review it.',
        options: ['be submitted', 'submit', 'submitting', 'have submit'],
        correctIndex: 0,
        explanation: 'Câu bị động với động từ khuyết thiếu: must + be + V3/ed ("phải được nộp").',
      },
      {
        id: 'b1_g10',
        number: 10,
        sentence: 'You _____ bring an umbrella; the weather forecast says it will be sunny all day.',
        options: ['mustn’t', 'don’t have to', 'shouldn’t to', 'cannot'],
        correctIndex: 1,
        explanation: '"don’t have to" diễn tả sự không cần thiết, khác với "mustn’t" (cấm đoán).',
      },
    ],
  },
  {
    id: 'builtin_b1_cloze_02',
    title: 'B1 Cloze Passage — The Rise of Remote Work',
    description: 'Bài đọc điền từ vào đoạn văn (6 chỗ trống) theo chuẩn bài thi đọc hiểu B1.',
    source: 'Mẫu sẵn có',
    builtin: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    stats: { attempts: 0, bestPercent: null, lastPracticedAt: null },
    questions: [
      {
        id: 'b1_c1',
        number: 1,
        blankNumber: 1,
        passage:
          'Over the past decade, remote work has transformed the way people (1) _____ their daily schedules. Instead of commuting for hours in heavy traffic, many employees can now complete their tasks from the comfort of their homes. This flexibility often leads (2) _____ higher job satisfaction and better work-life balance.\nHowever, working outside a traditional office also brings several (3) _____. Without face-to-face conversations, team members may sometimes feel isolated or misunderstand simple instructions. To solve this issue, modern companies (4) _____ heavily in digital collaboration tools and regular video check-ins.\nExperts believe that a hybrid model—combining remote days with in-office teamwork—will remain the (5) _____ popular choice for both employers and staff in the coming years, as long as clear communication rules are (6) _____ from the start.',
        sentence: 'Chỗ trống (1): "...transformed the way people (1) _____ their daily schedules."',
        options: ['manage', 'make', 'do', 'give'],
        correctIndex: 0,
        explanation: 'Collocation chuẩn: "manage a schedule" (quản lý thời gian biểu).',
      },
      {
        id: 'b1_c2',
        number: 2,
        blankNumber: 2,
        passage:
          'Over the past decade, remote work has transformed the way people (1) _____ their daily schedules. Instead of commuting for hours in heavy traffic, many employees can now complete their tasks from the comfort of their homes. This flexibility often leads (2) _____ higher job satisfaction and better work-life balance.\nHowever, working outside a traditional office also brings several (3) _____. Without face-to-face conversations, team members may sometimes feel isolated or misunderstand simple instructions. To solve this issue, modern companies (4) _____ heavily in digital collaboration tools and regular video check-ins.\nExperts believe that a hybrid model—combining remote days with in-office teamwork—will remain the (5) _____ popular choice for both employers and staff in the coming years, as long as clear communication rules are (6) _____ from the start.',
        sentence: 'Chỗ trống (2): "This flexibility often leads (2) _____ higher job satisfaction..."',
        options: ['for', 'to', 'into', 'with'],
        correctIndex: 1,
        explanation: 'Cấu trúc "lead to + N": dẫn đến điều gì đó.',
      },
      {
        id: 'b1_c3',
        number: 3,
        blankNumber: 3,
        passage:
          'Over the past decade, remote work has transformed the way people (1) _____ their daily schedules. Instead of commuting for hours in heavy traffic, many employees can now complete their tasks from the comfort of their homes. This flexibility often leads (2) _____ higher job satisfaction and better work-life balance.\nHowever, working outside a traditional office also brings several (3) _____. Without face-to-face conversations, team members may sometimes feel isolated or misunderstand simple instructions. To solve this issue, modern companies (4) _____ heavily in digital collaboration tools and regular video check-ins.\nExperts believe that a hybrid model—combining remote days with in-office teamwork—will remain the (5) _____ popular choice for both employers and staff in the coming years, as long as clear communication rules are (6) _____ from the start.',
        sentence: 'Chỗ trống (3): "...working outside a traditional office also brings several (3) _____."',
        options: ['benefits', 'solutions', 'challenges', 'rewards'],
        correctIndex: 2,
        explanation: 'Từ nối "However" báo hiệu sự tương phản với ưu điểm ở đoạn trước → cần danh từ "challenges" (thách thức).',
      },
      {
        id: 'b1_c4',
        number: 4,
        blankNumber: 4,
        passage:
          'Over the past decade, remote work has transformed the way people (1) _____ their daily schedules. Instead of commuting for hours in heavy traffic, many employees can now complete their tasks from the comfort of their homes. This flexibility often leads (2) _____ higher job satisfaction and better work-life balance.\nHowever, working outside a traditional office also brings several (3) _____. Without face-to-face conversations, team members may sometimes feel isolated or misunderstand simple instructions. To solve this issue, modern companies (4) _____ heavily in digital collaboration tools and regular video check-ins.\nExperts believe that a hybrid model—combining remote days with in-office teamwork—will remain the (5) _____ popular choice for both employers and staff in the coming years, as long as clear communication rules are (6) _____ from the start.',
        sentence: 'Chỗ trống (4): "...modern companies (4) _____ heavily in digital collaboration tools..."',
        options: ['spend', 'pay', 'cost', 'invest'],
        correctIndex: 3,
        explanation: 'Cụm động từ "invest (heavily) in something": đầu tư mạnh vào cái gì.',
      },
      {
        id: 'b1_c5',
        number: 5,
        blankNumber: 5,
        passage:
          'Over the past decade, remote work has transformed the way people (1) _____ their daily schedules. Instead of commuting for hours in heavy traffic, many employees can now complete their tasks from the comfort of their homes. This flexibility often leads (2) _____ higher job satisfaction and better work-life balance.\nHowever, working outside a traditional office also brings several (3) _____. Without face-to-face conversations, team members may sometimes feel isolated or misunderstand simple instructions. To solve this issue, modern companies (4) _____ heavily in digital collaboration tools and regular video check-ins.\nExperts believe that a hybrid model—combining remote days with in-office teamwork—will remain the (5) _____ popular choice for both employers and staff in the coming years, as long as clear communication rules are (6) _____ from the start.',
        sentence: 'Chỗ trống (5): "...will remain the (5) _____ popular choice for both employers and staff..."',
        options: ['most', 'more', 'much', 'very'],
        correctIndex: 0,
        explanation: 'So sánh nhất với tính từ dài "popular": the most popular.',
      },
      {
        id: 'b1_c6',
        number: 6,
        blankNumber: 6,
        passage:
          'Over the past decade, remote work has transformed the way people (1) _____ their daily schedules. Instead of commuting for hours in heavy traffic, many employees can now complete their tasks from the comfort of their homes. This flexibility often leads (2) _____ higher job satisfaction and better work-life balance.\nHowever, working outside a traditional office also brings several (3) _____. Without face-to-face conversations, team members may sometimes feel isolated or misunderstand simple instructions. To solve this issue, modern companies (4) _____ heavily in digital collaboration tools and regular video check-ins.\nExperts believe that a hybrid model—combining remote days with in-office teamwork—will remain the (5) _____ popular choice for both employers and staff in the coming years, as long as clear communication rules are (6) _____ from the start.',
        sentence: 'Chỗ trống (6): "...as long as clear communication rules are (6) _____ from the start."',
        options: ['done', 'established', 'invented', 'happened'],
        correctIndex: 1,
        explanation: 'Collocation chuẩn: "establish rules" (thiết lập quy tắc).',
      },
    ],
  },
];

/**
 * Generates a real, spec-compliant PDF-1.4 file containing a B1 English fill-in-the-blank
 * practice test + Answer Key. Zero external libraries required.
 */
export function createSamplePdfBlob() {
  const lines = [
    'ENGLISH B1 PRACTICE TEST - FILL IN THE BLANKS',
    'Choose the best option (A, B, C, or D) to complete each sentence.',
    '',
    '1. We decided to stay indoors _____ the heavy rain started suddenly.',
    'A. because   B. although   C. despite   D. unless',
    '',
    '2. My brother is interested _____ learning how to play the acoustic guitar.',
    'A. on   B. at   C. in   D. for',
    '',
    '3. Neither Sarah nor her friends _____ been to Japan before.',
    'A. has   B. have   C. was   D. is',
    '',
    '4. The museum was much _____ than we had expected from the online photos.',
    'A. impressive   B. most impressive   C. more impressive   D. impressively',
    '',
    '5. Please remember _____ all the windows before you leave the office.',
    'A. closing   B. close   C. closed   D. to close',
    '',
    '6. That is the software engineer _____ designed our new mobile application.',
    'A. whom   B. which   C. who   D. whose',
    '',
    '7. If he _____ earlier, he would not have missed the morning presentation.',
    'A. wakes up   B. had woken up   C. woke up   D. would wake up',
    '',
    '8. The conference has been put _____ until next month due to scheduling conflicts.',
    'A. off   B. on   C. up   D. away',
    '',
    'ANSWER KEY',
    '1. A   2. C   3. B   4. C   5. D   6. C   7. B   8. A',
  ];

  const escapePdfText = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  let stream = 'BT\n/F1 11 Tf\n50 780 Td\n16 TL\n';
  lines.forEach((line, i) => {
    if (i === 0) {
      stream += `(${escapePdfText(line)}) Tj\n`;
    } else {
      stream += `T* (${escapePdfText(line)}) Tj\n`;
    }
  });
  stream += 'ET\n';

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}
