const fs = require('fs');
const path = require('path');

const csvPath = 'e:\\dev\\class_002\\cleaned_employees.csv';
if (!fs.existsSync(csvPath)) {
    console.error('File not found:', csvPath);
    process.exit(1);
}
const content = fs.readFileSync(csvPath, 'utf8');

const lines = content.split('\n').map(line => line.trim()).filter(line => line.length > 0);
const headers = lines[0].split(',');

const rows = lines.slice(1).map(line => {
    const values = line.split(',');
    const obj = {};
    headers.forEach((header, index) => {
        obj[header] = values[index];
    });
    return obj;
});

console.log(`=== Cleaned CSV Verification ===`);
console.log(`Total rows: ${rows.length}`);

// 1. Employee ID 분석
const empIds = rows.map(r => r['사번']);
const badEmpIds = empIds.filter(id => !/^EMP-\d{4}$/.test(id));
console.log(`비정상 사번 형식: ${badEmpIds.length}건`);
if (badEmpIds.length > 0) console.log(badEmpIds);

// 2. 이름 분석
const names = rows.map(r => r['이름']);
const spacesInNames = names.filter(n => n && (n.startsWith(' ') || n.endsWith(' ')));
const questionNames = names.filter(n => n && (n.includes('?') || n.includes('□')));
const emptyNames = names.filter(n => !n);
console.log(`이름 앞뒤 공백 존재: ${spacesInNames.length}건`);
console.log(`이름 깨진 특수문자 존재: ${questionNames.length}건`);
console.log(`이름 누락: ${emptyNames.length}건`);

// 3. 이메일 분석
const emails = rows.map(r => r['이메일']);
const emptyEmails = emails.filter(e => !e);
const badEmails = emails.filter(e => e && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(e));
console.log(`이메일 누락: ${emptyEmails.length}건`);
console.log(`이메일 형식 오류: ${badEmails.length}건`);
if (badEmails.length > 0) console.log(badEmails);

// 4. 전화번호 분석
const phones = rows.map(r => r['전화번호']);
const badPhones = phones.filter(p => p && !/^010-\d{3,4}-\d{4}$/.test(p));
const emptyPhones = phones.filter(p => !p);
console.log(`전화번호 누락: ${emptyPhones.length}건`);
console.log(`비표준 전화번호 형식: ${badPhones.length}건`);
if (badPhones.length > 0) console.log(badPhones);

// 5. 입사일 분석
const joinDates = rows.map(r => r['입사일']);
const badDates = joinDates.filter(d => d && !/^\d{4}-\d{2}-\d{2}$/.test(d));
const emptyDates = joinDates.filter(d => !d);
console.log(`입사일 누락: ${emptyDates.length}건`);
console.log(`입사일 형식 비표준: ${badDates.length}건`);
if (badDates.length > 0) console.log(badDates);

// 6. 부서 분석
const departments = [...new Set(rows.map(r => r['부서']))];
console.log(`부서 목록 (Unique):`, departments);

// 7. 직급 분석
const positions = [...new Set(rows.map(r => r['직급']))];
console.log(`직급 목록 (Unique):`, positions);

// 8. 연봉 분석
const salaries = rows.map(r => r['연봉(원)']);
const badSalaries = salaries.filter(s => s && (isNaN(parseInt(s)) || parseInt(s) <= 0));
console.log(`연봉 비정상 (0 이하 또는 NaN): ${badSalaries.length}건`);
const emptySalaries = salaries.filter(s => !s);
console.log(`연봉 누락(공백): ${emptySalaries.length}건`);

console.log(`\n================================`);
