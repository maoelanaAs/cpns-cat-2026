-- ============================================================================
-- 02_SEED_DUMMY.SQL — 1 Paket Mini Tryout SKD CPNS 2026 (9 Soal Uji Coba)
-- ============================================================================

insert into public.packages (id, judul, deskripsi, durasi_menit, jumlah_soal, is_published)
values (
  '11111111-1111-4111-8111-111111111111',
  'Mini Tryout SKD CPNS 2026 — Paket Uji Coba',
  'Paket latihan singkat berisi 9 soal (3 TWK, 3 TIU, 3 TKP) untuk pengujian sistem CAT, timer, dan penilaian otomatis.',
  15,
  9,
  true
)
on conflict (id) do nothing;

insert into public.questions (
  package_id, nomor_urut, kategori, sub_materi, teks_soal, gambar_url, opsi, kunci_jawaban, pembahasan
)
values
  -- 1. TWK — Empat Konsensus Kebangsaan
  (
    '11111111-1111-4111-8111-111111111111',
    1,
    'TWK',
    'Empat Konsensus Kebangsaan',
    'Kedudukan Pancasila sebagai dasar negara Republik Indonesia tercantum secara resmi dalam...',
    null,
    '[
      {"key":"A","text":"Batang Tubuh UUD NRI Tahun 1945 Pasal 1"},
      {"key":"B","text":"Pembukaan UUD NRI Tahun 1945 Alinea Keempat"},
      {"key":"C","text":"Ketetapan MPR Nomor XVIII/MPR/1998"},
      {"key":"D","text":"Teks Proklamasi Kemerdekaan 17 Agustus 1945"},
      {"key":"E","text":"Piagam Jakarta 22 Juni 1945"}
    ]'::jsonb,
    '{"correct_option":"B"}'::jsonb,
    'Rumusan resmi Pancasila sebagai dasar negara Republik Indonesia tercantum pada Alinea Keempat Pembukaan UUD NRI Tahun 1945.'
  ),

  -- 2. TWK — Integritas
  (
    '11111111-1111-4111-8111-111111111111',
    2,
    'TWK',
    'Integritas',
    'Seorang ASN mengetahui rekan kerjanya menerima gratifikasi dari vendor pengadaan barang agar memenangkan tender. Sikap yang paling mencerminkan nilai integritas adalah...',
    null,
    '[
      {"key":"A","text":"Membiarkannya karena bukan merupakan tanggung jawab bidang kerjanya"},
      {"key":"B","text":"Menegur secara halus namun tidak melaporkan demi menjaga keharmonisan tim"},
      {"key":"C","text":"Melaporkan dugaan pelanggaran melalui saluran pengaduan resmi instansi disertai bukti objektif"},
      {"key":"D","text":"Mengumumkan kasus tersebut di media sosial agar cepat viral dan ditindak"},
      {"key":"E","text":"Meminta bagian agar bersedia merahasiakan tindakan tersebut"}
    ]'::jsonb,
    '{"correct_option":"C"}'::jsonb,
    'Integritas ASN menuntut keberanian bersikap jujur, menolak korupsi/gratifikasi, dan menempuh mekanisme pelaporan resmi (whistleblowing system) secara profesional.'
  ),

  -- 3. TWK — Bahasa Indonesia
  (
    '11111111-1111-4111-8111-111111111111',
    3,
    'TWK',
    'Bahasa Indonesia',
    'Penulisan kalimat berikut yang sesuai dengan kaidah Ejaan Bahasa Indonesia yang Disempurnakan (EYD V) adalah...',
    null,
    '[
      {"key":"A","text":"Para peserta ujian diharap membawa kartu identitas, alat tulis, dan materai."},
      {"key":"B","text":"Aktivitas pendaftaran CPNS dilakukan secara daring di portal resmi pemerintah."},
      {"key":"C","text":"Jadwal pelaksanaan seleksi sudah di rubah menjadi minggu depan."},
      {"key":"D","text":"Seluruh dokumen persyaratan harus diupload sebelum pukul 23.59 WIB."},
      {"key":"E","text":"Panitia menghimbau agar peserta datang lebih awal ke lokasi tes."}
    ]'::jsonb,
    '{"correct_option":"B"}'::jsonb,
    'Opsi B menggunakan kata baku (aktivitas, daring) dan penulisan kata depan yang tepat (di portal). Pada opsi lain terdapat bentuk tidak baku: materai (seharusnya meterai), di rubah (diubah), diupload (diunggah), dan menghimbau (mengimbau).'
  ),

  -- 4. TIU — Deret Angka
  (
    '11111111-1111-4111-8111-111111111111',
    4,
    'TIU',
    'Numerik - Deret Angka',
    'Tentukan angka selanjutnya dari deret berikut: 3, 6, 11, 18, 27, ...',
    null,
    '[
      {"key":"A","text":"34"},
      {"key":"B","text":"36"},
      {"key":"C","text":"38"},
      {"key":"D","text":"40"},
      {"key":"E","text":"42"}
    ]'::jsonb,
    '{"correct_option":"C"}'::jsonb,
    'Pola selisih antarangka bertambah dengan bilangan ganjil berurutan: +3, +5, +7, +9, sehingga langkah berikutnya adalah +11. Maka 27 + 11 = 38.'
  ),

  -- 5. TIU — Silogisme
  (
    '11111111-1111-4111-8111-111111111111',
    5,
    'TIU',
    'Verbal - Silogisme',
    'Semua peserta yang lulus SKD memenuhi nilai ambang batas. Sebagian pelamar formasi Analis Kebijakan tidak memenuhi nilai ambang batas. Kesimpulan yang paling tepat adalah...',
    null,
    '[
      {"key":"A","text":"Semua pelamar formasi Analis Kebijakan tidak lulus SKD."},
      {"key":"B","text":"Sebagian pelamar formasi Analis Kebijakan tidak lulus SKD."},
      {"key":"C","text":"Semua peserta yang memenuhi nilai ambang batas adalah pelamar Analis Kebijakan."},
      {"key":"D","text":"Tidak ada pelamar formasi Analis Kebijakan yang lulus SKD."},
      {"key":"E","text":"Sebagian peserta yang lulus SKD tidak memenuhi nilai ambang batas."}
    ]'::jsonb,
    '{"correct_option":"B"}'::jsonb,
    'Berdasarkan hukum silogisme (modus tollens): jika lulus SKD maka memenuhi ambang batas. Karena sebagian pelamar Analis Kebijakan tidak memenuhi ambang batas, maka sebagian pelamar tersebut pasti tidak lulus SKD.'
  ),

  -- 6. TIU — Perbandingan Kuantitatif
  (
    '11111111-1111-4111-8111-111111111111',
    6,
    'TIU',
    'Numerik - Perbandingan Kuantitatif',
    'Jika x = 25% dari 80 dan y = 1/3 dari 66, maka hubungan antara x dan y yang tepat adalah...',
    null,
    '[
      {"key":"A","text":"x > y"},
      {"key":"B","text":"x < y"},
      {"key":"C","text":"x = y"},
      {"key":"D","text":"x = 2y"},
      {"key":"E","text":"Hubungan x dan y tidak dapat ditentukan"}
    ]'::jsonb,
    '{"correct_option":"B"}'::jsonb,
    'Nilai x = (25/100) x 80 = 20, sedangkan nilai y = (1/3) x 66 = 22. Karena 20 lebih kecil dari 22, maka x < y.'
  ),

  -- 7. TKP — Pelayanan Publik
  (
    '11111111-1111-4111-8111-111111111111',
    7,
    'TKP',
    'Pelayanan Publik',
    'Saat jam istirahat baru dimulai, datang seorang warga lanjut usia dari daerah terpencil yang kesulitan mengurus berkas layanan karena belum memahami alur antrean. Tindakan yang paling tepat Anda lakukan adalah...',
    null,
    '[
      {"key":"A","text":"Menjelaskan dengan ramah bahwa loket sedang istirahat dan memintanya menunggu hingga jam buka kembali."},
      {"key":"B","text":"Membantu mengarahkan alur dan memeriksa kelengkapan berkasnya dengan ramah agar prosesnya cepat, atau melayaninya jika memungkinkan."},
      {"key":"C","text":"Meminta petugas keamanan untuk membantunya sementara Anda tetap beristirahat."},
      {"key":"D","text":"Menunjukkan papan informasi alur pelayanan agar ia membacanya sendiri."},
      {"key":"E","text":"Meminta rekan kerja lain yang masih di ruangan untuk segera melayani warga tersebut."}
    ]'::jsonb,
    '{"weights":{"A":3,"B":5,"C":2,"D":1,"E":4}}'::jsonb,
    'Indikator pelayanan publik tertinggi adalah empati, responsif, dan memberi solusi nyata bagi kelompok rentan (lansia) tanpa mengabaikan keramahan. Opsi B bernilai 5 poin.'
  ),

  -- 8. TKP — Adaptasi Terhadap Perkembangan TIK
  (
    '11111111-1111-4111-8111-111111111111',
    8,
    'TKP',
    'Adaptasi Terhadap Perkembangan TIK',
    'Instansi Anda baru meluncurkan aplikasi persuratan digital untuk menggantikan sistem manual, namun sebagian pegawai senior mengeluh kesulitan menggunakannya. Sebagai pegawai yang lebih cepat memahami sistem tersebut, sikap Anda adalah...',
    null,
    '[
      {"key":"A","text":"Fokus menyelesaikan pekerjaan sendiri dengan aplikasi baru agar target pribadi tercapai."},
      {"key":"B","text":"Menunggu bagian IT mengadakan pelatihan resmi untuk para pegawai senior."},
      {"key":"C","text":"Mengusulkan agar sistem manual tetap dipertahankan berdampingan dengan sistem digital."},
      {"key":"D","text":"Berinisiatif membuat panduan singkat bergambar dan meluangkan waktu mendampingi rekan senior berlatih."},
      {"key":"E","text":"Membantu menginputkan dokumen milik rekan senior setiap kali mereka meminta tolong."}
    ]'::jsonb,
    '{"weights":{"A":2,"B":3,"C":1,"D":5,"E":4}}'::jsonb,
    'Adaptasi TIK yang unggul tidak hanya menguasai teknologi secara pribadi, tetapi juga mendorong transfer pengetahuan dan kemandirian tim. Opsi D bernilai 5 poin.'
  ),

  -- 9. TKP — Antiradikalisme
  (
    '11111111-1111-4111-8111-111111111111',
    9,
    'TKP',
    'Antiradikalisme',
    'Di grup pesan singkat lingkungan tempat tinggal, seseorang membagikan artikel provokatif yang mengajak menolak aturan negara dan memicu kebencian terhadap kelompok tertentu. Sikap yang paling tepat Anda tunjukkan adalah...',
    null,
    '[
      {"key":"A","text":"Langsung keluar dari grup tanpa memberikan tanggapan apa pun."},
      {"key":"B","text":"Membalas dengan nada keras agar pengirim merasa jera di depan anggota grup lain."},
      {"key":"C","text":"Mengklarifikasi dengan data objektif secara santun, mengingatkan pentingnya persatuan, dan berkoordinasi dengan admin grup menjaga kondusivitas."},
      {"key":"D","text":"Mendiamkan pesan tersebut agar tidak memperpanjang perdebatan di grup."},
      {"key":"E","text":"Menghubungi admin grup secara pribadi untuk meminta pesan tersebut dihapus tanpa berkomentar."}
    ]'::jsonb,
    '{"weights":{"A":2,"B":1,"C":5,"D":3,"E":4}}'::jsonb,
    'Sikap antiradikalisme yang ideal adalah aktif meluruskan narasi kebencian secara tenang, objektif, dan solutif sambil menjaga kerukunan sosial. Opsi C bernilai 5 poin.'
  )
on conflict (package_id, nomor_urut) do nothing;