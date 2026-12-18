/* =========================================================
 * texts.js — Kho từ, câu và đoạn văn dùng trong bài luyện.
 * Có thể thêm từ / câu / đoạn văn mới vào các danh sách dưới đây.
 * Ứng dụng tự lọc những từ chỉ dùng các phím bé đã học.
 * ========================================================= */
window.TM = window.TM || {};

TM.TEXTS = {
  // ---- Từ tiếng Anh (chữ thường). Ứng dụng tự chọn từ phù hợp với phím đã học. ----
  words: (
    // hàng phím cơ sở
    'a as ask asks add adds all alas fad fall falls flask lad lads sad dad dads salad salads lass ' +
    'glad flag flags gas hall half has had hash dash flash shall shell gal lash ash ask jag lag sag hag ' +
    'jak sash glass dash' + ' ' +
    // hàng trên + cơ sở
    'the they then there their this that what was were we he she her here hear his hi it is its if ' +
    'too to tea tree free fresh desk red read ride rise tide side wide wife life like likes lake take ' +
    'make made fade date gate late great tired write white quite quiet quick quill queen ' +
    'jet jug just jail joke jokes tight light right fight sight kite kites dog dogs frog fish ' +
    'egg eggs leg legs pig pigs pie pies pear peas seed seeds feet feel deep keep sleep sheep ' +
    'house horse rose hope pot top stop step shop ship sip tip lip hip hug us our out outside ' +
    'put pull push play plays player sport sports rope ripe pipe type yes yet you your yard year ' +
    'day days way say says stay away today yellow hello happy puppy party story history tooth ' +
    'water fire forest field flower garden letter people paper pepper proud kitty ' +
    'wall wish will well wet west wait wake walk talk tall ' +
    // hàng dưới + tất cả
    'cat cats can car cars cake cakes come comes cup cups cow cows box boxes six fox mix ' +
    'zoo zebra lazy maze size buzz bee bees bird birds book books baby ball balls blue black ' +
    'brown bread bring big bike bus bed back bag bat bear bean best but by ' +
    'man men map milk moon mom more mouse much music my name nice nine night no not now nose ' +
    'cloud clock class clean climb cold color count cousin cream crown cute ' +
    'van very vest visit voice view vine move love live five seven eleven river never over ' +
    'next box exam extra taxi wax ' +
    'animal apple banana basket candy computer dance desk dinner doctor dream drink drum ' +
    'family farm friend funny game green grow hand help home hot ice idea jam juice jump kind king ' +
    'lamp learn lemon lion little long lunch mango monkey morning mother father brother sister ' +
    'open orange panda pencil pink plant plane please rain rainbow robot room run school smile snow ' +
    'song star summer sun swim table teacher tiger train turtle umbrella under window winter world'
  ).split(/\s+/).filter(Boolean),

  // ---- Cụm từ ngắn (chữ thường, không dấu câu) ----
  phrases: [
    'a red hat', 'a big dog', 'my blue bike', 'the green tree', 'a little cat', 'two white sheep',
    'a hot cup of tea', 'my best friend', 'a happy day', 'the yellow sun', 'a pink flower',
    'go to school', 'read a book', 'play with me', 'jump and run', 'look at the sky',
    'a box of toys', 'the old house', 'ride a bike', 'fly a kite', 'eat an apple', 'drink some milk',
    'sing a song', 'draw a cat', 'the quiet zoo', 'five brown foxes', 'a lazy panda', 'six fresh eggs'
  ],

  // ---- Câu tiếng Anh đơn giản (chữ thường, cấp độ 5) ----
  sentencesLower: [
    'the cat is on the mat', 'i like to read books', 'we go to school by bus', 'my dog can run fast',
    'the sun is hot today', 'she has a red kite', 'he likes green apples', 'we play in the park',
    'the bird sings a song', 'i can swim in the river', 'my mom makes a cake', 'the fish swim in the water',
    'look at the big moon', 'the frog jumps very high', 'we love our family', 'the panda eats green leaves',
    'my friend has a blue bike', 'it is time to sleep', 'the zebra has black lines', 'i drink milk every day'
  ],

  // ---- Câu tiếng Anh có chữ hoa và dấu câu (cấp độ 6) ----
  sentencesEn: [
    'My name is Minh.', 'I am eight years old.', 'This is my school.', 'I love my family.',
    'The sky is blue.', 'Do you like cats?', 'Yes, I do.', 'Look at the rainbow!', 'We play football after school.',
    'Tom has a little dog.', 'Can you swim?', 'It is a sunny day.', 'Hello, how are you?', 'I am fine, thank you.',
    'The monkey eats a banana.', 'Mai and Nam are friends.', 'What color is it?', 'It is green and yellow.',
    'I read a book before bed.', 'Happy birthday to you!', 'Let\'s go to the park.', 'Where is my pencil?'
  ],

  // ---- Đoạn văn tiếng Anh ngắn ----
  paragraphsEn: [
    'I have a cat. Her name is Kiki. She is white and soft. Kiki likes to sleep in the sun. When I come home, she runs to me.',
    'Today is Sunday. We go to the park. My brother flies a kite. My sister and I ride our bikes. We are very happy.',
    'The little frog lives in a pond. Every morning, he sits on a green leaf. He sings to the fish and the birds. Everyone loves his song.',
    'My school is big and clean. There are many trees in the yard. At break time, we play games and read books. I love my school.',
    'Look at the night sky! The moon is round and bright. Little stars shine like gold. I make a wish and go to sleep.'
  ],

  // ---- Từ tiếng Việt (luyện Telex) ----
  wordsVi: [
    'bà', 'mẹ', 'bố', 'cá', 'gà', 'hoa', 'lá', 'cây', 'nhà', 'đi', 'đỏ', 'đá', 'ăn', 'ơi', 'ư', 'mưa', 'sư', 'tư',
    'trường', 'học', 'bàn', 'ghế', 'sách', 'vở', 'bút', 'chì', 'thước', 'cô', 'thầy', 'bạn', 'vui', 'khỏe',
    'mèo', 'chó', 'bướm', 'chim', 'trăng', 'sao', 'nắng', 'gió', 'sông', 'biển', 'núi', 'đồng', 'lúa', 'quê',
    'Việt', 'Nam', 'Hà', 'Nội', 'em', 'anh', 'chị', 'ông', 'yêu', 'thương', 'ngoan', 'giỏi', 'đẹp', 'xanh'
  ],

  // ---- Câu tiếng Việt đơn giản ----
  sentencesVi: [
    'Em yêu trường em.', 'Mẹ đi chợ mua cá.', 'Bố đọc báo buổi sáng.', 'Bà kể chuyện cổ tích.',
    'Con mèo nằm sưởi nắng.', 'Hoa hồng nở đỏ thắm.', 'Em học bài rất chăm.', 'Trời hôm nay thật đẹp.',
    'Cô giáo khen em ngoan.', 'Chú chim hót líu lo.', 'Em thích đọc sách.', 'Cả nhà đi chơi công viên.',
    'Bạn Nam đá bóng giỏi.', 'Mùa thu lá vàng rơi.', 'Em là học sinh lớp hai.', 'Hà Nội có Hồ Gươm.',
    'Mặt trời mọc ở phía đông.', 'Em giúp mẹ quét nhà.', 'Đàn cá bơi tung tăng.', 'Ông trồng cây vú sữa.'
  ],

  // ---- Đoạn văn tiếng Việt ngắn ----
  paragraphsVi: [
    'Nhà em có một chú mèo mướp. Chú có bộ lông mềm như nhung. Mỗi sáng, chú nằm sưởi nắng bên cửa sổ. Em rất yêu chú mèo nhỏ.',
    'Sáng nay, cả lớp em đi tham quan vườn bách thảo. Ở đó có rất nhiều cây xanh và hoa đẹp. Chúng em được nghe cô kể về các loài cây.',
    'Mùa xuân đến, cây cối đâm chồi nảy lộc. Chim én bay về ríu rít. Ai cũng vui vẻ đón Tết. Em được mặc áo mới và đi chúc Tết ông bà.',
    'Em có một người bạn thân tên là Lan. Lan rất chăm học và hay giúp đỡ mọi người. Giờ ra chơi, chúng em cùng nhau đọc truyện.'
  ],

  // ---- Đoạn văn dài hơn cho cấp độ 7 (sắp xếp từ dễ đến khó) ----
  speedEn: [
    'the sun is up and the sky is blue. birds sing in the trees. a little dog runs in the park. we walk to school and say hello to our friends.',
    'Every morning I wake up early. I wash my face, brush my teeth and eat breakfast with my family. Then my father takes me to school.',
    'Our class has a small garden. We plant beans, tomatoes and sunflowers. Every day we give them water. After a few weeks, the plants grow tall and green.',
    'Once upon a time, a clever rabbit lived near a quiet forest. One day, he met a slow turtle on the road. "Let\'s have a race!" said the rabbit. The turtle smiled and said, "Okay, let\'s go."',
    'Reading is a wonderful habit. When we read books, we can visit faraway places, meet new friends and learn amazing things. Try to read a few pages every day, and you will see how much you grow!'
  ],

  // ---- Bài phím số (nâng cao, không bắt buộc) ----
  numbers: [
    '1 2 3 4 5', '6 7 8 9 0', '10 20 30 40 50', 'I have 2 cats and 3 dogs.', 'There are 12 months in a year.',
    'My class has 35 students.', '7 days in 1 week', '2026 is a good year', 'Room 104', 'page 58'
  ]
};
