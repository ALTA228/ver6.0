const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();

app.use(express.static(__dirname));
app.use(cors());
app.use(express.json());


// Налаштування підключення до ЛОКАЛЬНОЇ бази даних MySQL Workbench
const dbConfig = {
    host: '127.0.0.1',        // Твій локальний комп'ютер (localhost)
    port: 3306,               // Стандартний порт локального MySQL
    user: 'root',             // Твій локальний користувач
    password: 'pohomov38',    // Твій пароль до локального Workbench
    database: 'vitalsync_project', // Твоя локальна база даних
    multipleStatements: true,
    connectTimeout: 20000
};

let db;

function handleDisconnect() {
    db = mysql.createConnection(dbConfig);

    db.connect(err => {
        if (err) {
            console.error('❌ ПОМИЛКА ПІДКЛЮЧЕННЯ ДО БАЗИ:', err.message);
            setTimeout(handleDisconnect, 2000);
        } else {
            console.log('✅ VitalSync: Локальна база MySQL Workbench на зв’язку!');
            initializeDatabase();
        }
    });

    db.on('error', err => {
        if (err.code === 'PROTOCOL_CONNECTION_LOST') {
            handleDisconnect();
        } else {
            throw err;
        }
    });
}

function initializeDatabase() {
    const initSql = `
    CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        login VARCHAR(255) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL
    );
    CREATE TABLE IF NOT EXISTS health_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT,
        weight FLOAT, height FLOAT, distance_km FLOAT,
        sleep_hours FLOAT, water_liters FLOAT,
        calories_intake INT, kcal_target INT,
        date_recorded DATE, bmi FLOAT,
        UNIQUE KEY (user_id, date_recorded),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );`;

    db.query(initSql, (err) => {
        if (err) console.error('❌ ПОМИЛКА ІНІЦІАЛІЗАЦІЇ ТАБЛИЦЬ:', err.message);
        else console.log('🚀 СТРУКТУРА VitalSync ГОТОВА!');
    });
}

handleDisconnect();

// --- API МАРШРУТИ ---

// Реєстрація та логін
app.post('/api/register', (req, res) => {
    const { login, password } = req.body;
    db.query("SELECT * FROM users WHERE login = ?", [login], (err, results) => {
        if (err) return res.status(500).json({ error: "Помилка бази" });

        if (results.length > 0) {
            if (results[0].password === password) {
                return res.json({ success: true, userId: results[0].id });
            } else {
                return res.status(401).json({ error: "Невірний пароль" });
            }
        } else {
            db.query("INSERT INTO users (login, password) VALUES (?, ?)", [login, password], (err, result) => {
                if (err) return res.status(500).json({ error: "Помилка створення акаунта" });
                res.json({ success: true, userId: result.insertId });
            });
        }
    });
});

// Оновлений маршрут дашборду: фіксить баг відображення нікнейму для нових юзерів
app.get('/api/dashboard/:id', (req, res) => {
    // 1. Спочатку залізобетонно дізнаємося логін користувача по його ID
    db.query("SELECT login FROM users WHERE id = ?", [req.params.id], (err, userResults) => {
        if (err) return res.status(500).send(err.message);

        // Якщо юзера взагалі немає в базі
        if (userResults.length === 0) return res.json({ login: "Спортсмен" });

        const userLogin = userResults[0].login;

        // 2. Шукаємо останній біометричний запис цього користувача
        const logSql = "SELECT * FROM health_logs WHERE user_id = ? ORDER BY date_recorded DESC, id DESC LIMIT 1";
        db.query(logSql, [req.params.id], (err, logResults) => {
            if (err) return res.status(500).send(err.message);

            // Якщо юзер новий і логів ще нуль — повертаємо його нік і нульові показники
            if (logResults.length === 0) {
                return res.json({ login: userLogin, weight: 0, height: 0, bmi: 0 });
            }

            // Якщо запис є — склеюємо нікнейм з останніми показниками
            res.json({ login: userLogin, ...logResults[0] });
        });
    });
});

// Маршрут для архіву логів (History)
app.get('/api/history/:id', (req, res) => {
    console.log(`📜 Запит історії для користувача ID: ${req.params.id}`);
    const sql = "SELECT * FROM health_logs WHERE user_id = ? ORDER BY date_recorded DESC, id DESC";

    db.query(sql, [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Оновлення або внесення нових даних
app.post('/api/update', (req, res) => {
    const { userId, weight, height, steps, sleep, water, kcal, kcalTarget, bmi } = req.body;
    const today = new Date().toISOString().slice(0, 10);

    const sql = `
        INSERT INTO health_logs (user_id, weight, height, distance_km, sleep_hours, water_liters, calories_intake, kcal_target, date_recorded, bmi)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) 
        ON DUPLICATE KEY UPDATE 
            weight=VALUES(weight), height=VALUES(height), distance_km=VALUES(distance_km),
            sleep_hours=VALUES(sleep_hours), water_liters=VALUES(water_liters),
            calories_intake=VALUES(calories_intake), kcal_target=VALUES(kcal_target), bmi=VALUES(bmi)`;

    db.query(sql, [userId, weight, height, steps, sleep, water, kcal, kcalTarget, today, bmi], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ status: "success" });
    });
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
    console.log(`🚀 СЕРВЕР VitalSync ЖИВИЙ НА ПОРТУ ${PORT}`);
});