const fs = require('fs');
const path = require('path');

const csvPath = path.join(__dirname, '..', 'dirty_employees.csv');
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

// 부서별 연봉 합산 그룹화
const deptStats = {};
rows.forEach(r => {
    const dept = r['부서'] || '미지정';
    const salRaw = r['연봉(원)'];
    
    if (!deptStats[dept]) {
        deptStats[dept] = {
            totalSalary: 0,
            validEmployeeCount: 0,
            totalEmployeeCount: 0
        };
    }

    deptStats[dept].totalEmployeeCount += 1;

    if (salRaw) {
        const salary = parseInt(salRaw);
        if (!isNaN(salary) && salary > 0) {
            deptStats[dept].totalSalary += salary;
            deptStats[dept].validEmployeeCount += 1;
        }
    }
});

// 통계 데이터 배열로 변환 및 정렬 (평균 연봉 내림차순)
const statsList = Object.entries(deptStats).map(([dept, data]) => {
    const average = data.validEmployeeCount > 0 ? Math.round(data.totalSalary / data.validEmployeeCount) : 0;
    return {
        dept,
        totalSalary: data.totalSalary,
        averageSalary: average,
        validCount: data.validEmployeeCount,
        totalCount: data.totalEmployeeCount
    };
}).sort((a, b) => b.averageSalary - a.averageSalary);

console.log('=== 부서별 연봉 통계 결과 (단위: 원) ===');
statsList.forEach(stat => {
    console.log(`${stat.dept} | 인원: ${stat.totalCount}명 (유효연봉: ${stat.validCount}명) | 합계: ${stat.totalSalary.toLocaleString()}원 | 평균: ${stat.averageSalary.toLocaleString()}원`);
});
