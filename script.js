let quizDatabase = {};

// Memuat bank soal dari file questions.json saat halaman dibuka
document.addEventListener("DOMContentLoaded", async () => {
    try {
        const response = await fetch("questions.json");
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        quizDatabase = await response.json();
    } catch (error) {
        console.error("Gagal memuat questions.json:", error);
        alert(
            "Gagal memuat bank soal (questions.json).\n\n" +
            "Catatan: Karena browser memblokir fetch() pada protokol file://, jalankan folder ini menggunakan Local Server (seperti ekstensi Live Server di VS Code, Laragon/XAMPP, atau upload ke hosting/GitHub Pages)."
        );
    }
});

// =========================================================================
    // LOGIKA PERMAINAN & ANTI-CURANG
    // =========================================================================
    let currentQuestions = [];
    let currentQuizTitle = "";
    let studentName = "";
    let currentIndex = 0;
    let score = 0;
    let warnings = 0;
    let isQuizActive = false;
    let isAnswered = false;

    function startQuiz(categoryKey) {
        const nameInput = document.getElementById("student-name").value.trim();
        if (!nameInput) {
            alert("Silakan masukkan Nama Lengkap terlebih dahulu sebelum memilih kuis!");
            document.getElementById("student-name").focus();
            return;
        }

        if (!quizDatabase || !quizDatabase[categoryKey]) {
            alert("Data soal belum siap atau gagal dimuat dari questions.json. Pastikan membuka lewat Local Server / Hosting!");
            return;
        }

        studentName = nameInput;
        currentQuizTitle = quizDatabase[categoryKey].title;
        // Acak urutan 20 soal
        currentQuestions = [...quizDatabase[categoryKey].questions].sort(() => Math.random() - 0.5);
        
        currentIndex = 0;
        score = 0;
        warnings = 0;
        isQuizActive = true;

        enterFullscreen();

        document.getElementById("home-screen").classList.add("hidden");
        document.getElementById("result-screen").classList.add("hidden");
        document.getElementById("quiz-screen").classList.remove("hidden");

        updateStatusBar();
        loadQuestion();
    }

    function loadQuestion() {
        isAnswered = false;
        const qData = currentQuestions[currentIndex];
        
        document.getElementById("question-topic").innerText = `${currentQuizTitle} • ${qData.topic}`;
        document.getElementById("question-text").innerText = `${currentIndex + 1}. ${qData.q}`;
        
        const optionsContainer = document.getElementById("options-container");
        optionsContainer.innerHTML = "";
        
        const prefixes = ["A", "B", "C", "D"];
        qData.options.forEach((opt, idx) => {
            const btn = document.createElement("button");
            btn.className = "option-btn";
            btn.innerHTML = `<span class="option-prefix">${prefixes[idx]}</span> <span>${opt}</span>`;
            btn.onclick = () => selectAnswer(idx, btn);
            optionsContainer.appendChild(btn);
        });

        document.getElementById("feedback-box").classList.add("hidden");
        document.getElementById("next-btn").classList.add("hidden");
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function selectAnswer(selectedIndex, btnElement) {
        if (isAnswered) return;
        isAnswered = true;

        const qData = currentQuestions[currentIndex];
        const allBtns = document.querySelectorAll(".option-btn");

        // Nonaktifkan semua tombol setelah memilih
        allBtns.forEach((b) => {
            b.disabled = true;
        });

        if (selectedIndex === qData.answer) {
            // Jika BENAR: tandai hijau, tambah 5 poin (20 soal x 5 = 100), tampilkan pembahasan
            btnElement.classList.add("correct");
            score += 5;
            updateStatusBar();
            showFeedback(true, `✅ Jawaban Benar! (+5 Poin)
${qData.explanation}`);
        } else {
            // Jika SALAH: HANYA tandai pilihan siswa yang salah (merah), JANGAN reveal jawaban yang benar!
            btnElement.classList.add("wrong");
            showFeedback(false, `❌ Jawaban kurang tepat. Ayo ingat kembali konsep materinya untuk percobaan berikutnya!`);
        }

        const nextBtn = document.getElementById("next-btn");
        if (currentIndex === currentQuestions.length - 1) {
            nextBtn.innerText = "Selesai & Lihat Nilai Akhir ➔";
            nextBtn.onclick = () => endQuiz("Kamu telah menyelesaikan seluruh 20 soal remedial.");
        } else {
            nextBtn.innerText = "Lanjut ke Soal Berikutnya ➔";
            nextBtn.onclick = nextQuestion;
        }
        nextBtn.classList.remove("hidden");
    }

    function showFeedback(isCorrect, text) {
        const fb = document.getElementById("feedback-box");
        fb.className = `feedback-box ${isCorrect ? "feedback-correct" : "feedback-wrong"}`;
        fb.innerText = text;
        fb.classList.remove("hidden");
    }

    function nextQuestion() {
        currentIndex++;
        updateStatusBar();
        loadQuestion();
    }

    function updateStatusBar() {
        document.getElementById("progress-text").innerText = `Soal ${currentIndex + 1}/${currentQuestions.length}`;
        document.getElementById("score-live").innerText = `Skor: ${score}`;
        document.getElementById("warning-text").innerText = `Pelanggaran: ${warnings}/3`;
    }

    function endQuiz(reasonText) {
        isQuizActive = false;
        document.getElementById("cheat-modal").classList.add("hidden");
        exitFullscreen();

        document.getElementById("quiz-screen").classList.add("hidden");
        document.getElementById("result-screen").classList.remove("hidden");

        document.getElementById("final-score").innerText = score;
        document.getElementById("student-summary").innerText = `${studentName} — ${currentQuizTitle}`;

        // KKM = 70 untuk semua mapel dan kelas
        const passed = score >= 70;
        const statusEl = document.getElementById("status-message");
        if (passed) {
            document.getElementById("result-title").innerText = "🎉 Selamat, Lulus Remedial!";
            statusEl.innerHTML = `${reasonText}<br><strong style="color:#059669;">Status: TUNTAS (Memenuhi KKM ≥ 70)</strong>`;
        } else {
            document.getElementById("result-title").innerText = "📚 Belum Tuntas, Yuk Coba Lagi!";
            statusEl.innerHTML = `${reasonText}<br><strong style="color:#dc2626;">Status: BELUM TUNTAS (KKM 70). Silakan pelajari kembali materinya dan ulangi kuis!</strong>`;
        }
    }

    function resetToHome() {
        document.getElementById("result-screen").classList.add("hidden");
        document.getElementById("home-screen").classList.remove("hidden");
    }

    // =========================================================================
    // SISTEM KEAMANAN ANTI-PINDAH TAB / KELUAR APLIKASI (MENDUKUNG HP & DESKTOP)
    // =========================================================================
    function enterFullscreen() {
        const elem = document.documentElement;
        if (elem.requestFullscreen) {
            elem.requestFullscreen().catch(() => {});
        } else if (elem.webkitRequestFullscreen) {
            elem.webkitRequestFullscreen();
        }
    }

    function exitFullscreen() {
        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        }
    }

    function resumeFullscreen() {
        document.getElementById("cheat-modal").classList.add("hidden");
        enterFullscreen();
    }

    function triggerViolation(reason) {
        if (!isQuizActive) return;
        warnings++;
        updateStatusBar();

        if (warnings >= 3) {
            endQuiz("⛔ Kuis dihentikan otomatis karena kamu melebihi batas maksimal 3 kali pelanggaran keluar layar/tab!");
        } else {
            document.getElementById("cheat-message").innerText = 
                `${reason} (Peringatan ${warnings} dari 3). Jika mencapai 3 kali, kuis akan langsung dihentikan!`;
            document.getElementById("cheat-modal").classList.remove("hidden");
        }
    }

    // Deteksi pindah tab / pindah aplikasi / tekan tombol Home di HP
    document.addEventListener("visibilitychange", () => {
        if (document.hidden && isQuizActive) {
            triggerViolation("Kamu terdeteksi berpindah tab atau keluar dari browser!");
        }
    });

    // Deteksi keluar dari mode Fullscreen
    document.addEventListener("fullscreenchange", () => {
        if (!document.fullscreenElement && isQuizActive) {
            triggerViolation("Kamu keluar dari mode layar penuh ujian!");
        }
    });

    // Blokir klik kanan / tahan lama untuk copy teks
    document.addEventListener("contextmenu", (e) => {
        if (isQuizActive) e.preventDefault();
    });

    document.addEventListener("keydown", (e) => {
        if (!isQuizActive) return;
        if (
            e.key === "F12" ||
            (e.ctrlKey && ["c", "v", "u", "s", "p", "t", "n", "w"].includes(e.key.toLowerCase())) ||
            (e.altKey && e.key === "Tab")
        ) {
            e.preventDefault();
            triggerViolation("Penggunaan tombol pintasan dilarang selama ujian!");
        }
    });

