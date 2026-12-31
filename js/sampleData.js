/**
 * Built-in B1 English practice sets + zero-dependency sample PDF generator
 * so users can immediately practice or test uploading a real PDF file.
 */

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
