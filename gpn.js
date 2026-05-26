// Функція для обрахунку ІМТ для Лабораторної роботи №6
function rez() {
    var height = document.getElementById('k1').value;
    var weight = document.getElementById('k2').value;
    var result;

    if (!height || !weight) {
        alert("Error: Enter height and weight!");
        return;
    }

    var heightInMeters = height / 100;
    result = weight / (heightInMeters * heightInMeters);
    result = result.toFixed(2);

    var statusMarker = "";
    if (result < 18.5) {
        statusMarker = "deficit";
    } else if (result <= 25) {
        statusMarker = "norma";
    } else {
        statusMarker = "overweight";
    }

    // Викликаємо функцію обробки результату, яка лежить в HTML
    displayBmiResult(result, statusMarker);
}