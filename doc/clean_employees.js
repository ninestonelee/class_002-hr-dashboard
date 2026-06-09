const fs = require('fs');
const path = require('path');

const csvPath = 'e:\\dev\\class_002\\dirty_employees.csv';
const outputPath = 'e:\\dev\\class_002\\dirty_employees.csv'; // 원본에 덮어씌우기 전, 일단 검증할 수 있게 임시 저장할 수도 있으나 direct로 덮어쓰거나 별도 파일로 뽑아도 됨. 여기서는 안전을 위해 dirty_employees_cleaned.csv로 먼저 생성한 후 원본에 덮어씌운다.
const tempCleanedPath = 'e:\\dev\\class_002\\cleaned_employees.csv';

const content = fs.readFileSync(csvPath, 'utf8');

// CSV Simple Parser
const lines = content.split('\n').map(line => line.trim()).filter(line => line.length > 0);
const headers = lines[0].split(',');

// 데이터 파싱
const rawRows = lines.slice(1).map(line => {
    const values = line.split(',');
    const obj = {};
    headers.forEach((header, index) => {
        obj[header] = values[index] ? values[index].trim() : '';
    });
    return obj;
});

// 1. 부서 표준 매핑 사전
const deptMap = {
    '마케팅팀': '마케팅팀', '마케팅실': '마케팅팀', '마케팅부': '마케팅팀', 'Marketing': '마케팅팀',
    'Planning': '기획팀', '기획팀': '기획팀', '기획부': '기획팀',
    '전략기획': '전략기획팀',
    'Design': '디자인팀', '디자인': '디자인팀', '디자인팀': '디자인팀',
    'Finance': '재무팀', '재무부': '재무팀', '재무팀': '재무팀',
    '회계팀': '회계팀',
    '법무실': '법무팀', 'Legal': '법무팀', '법무': '법무팀', '법무팀': '법무팀',
    'Sales': '영업팀', '영업부': '영업팀', '영업팀': '영업팀',
    '영업1팀': '영업1팀',
    'Development': '개발팀', '개발부': '개발팀', '개발팀': '개발팀', '개발팀 ': '개발팀', ' 개발팀': '개발팀', '개발실': '개발팀', ' 개발팀': '개발팀',
    'CS': '고객지원팀', '고객센터': '고객지원팀', '고객지원팀': '고객지원팀', 'Customer Support': '고객지원팀',
    '인사부': '인사팀', 'HR': '인사팀', '인사팀': '인사팀', 'Human Resources': '인사팀',
    'Operations': '운영팀', '운영팀': '운영팀', '운영': '운영팀',
    '운영지원': '운영지원팀',
    'UX팀': 'UX팀'
};

// 2. 직급 표준 매핑 사전
const posMap = {
    'Director': '이사', 'VP': '이사', '이사': '이사',
    '부장님': '부장', '부장': '부장',
    '차장': '차장', '차장님': '차장', 'Senior Manager': '차장',
    '과장': '과장', '과장님': '과장', 'Manager': '과장',
    '대리': '대리', '대리님': '대리',
    '주임': '주임',
    'TL': '팀장', 'Team Lead': '팀장', '팀장': '팀장', '팀장님': '팀장',
    'Staff': '사원', '사원': '사원'
};

// 3. 정제 로직 적용
const cleanedRows = [];

rawRows.forEach(row => {
    // 9000번대 사번은 중복 제거를 위해 일단 표시하고 나중에 필터링
    const empIdRaw = row['사번'];
    let empIdClean = empIdRaw.toUpperCase().replace(/\s/g, '');
    // EMP0101 -> EMP-0101
    if (/^EMP\d{4}$/.test(empIdClean)) {
        empIdClean = 'EMP-' + empIdClean.slice(3);
    }

    const empNumStr = empIdClean.replace('EMP-', '');
    const isTempEmpId = /^9\d{3}$/.test(empNumStr); // 9000번대 임시 사번 여부

    // 이름 정제
    let nameClean = row['이름'] ? row['이름'].trim() : '';
    if (!nameClean) {
        nameClean = `사원_${empNumStr}`;
    } else {
        // 깨진 글자 치환 (방안 A: *로 마스킹)
        nameClean = nameClean.replace(/[\?□]/g, '*');
    }

    // 이메일 정제
    let emailClean = row['이메일'] ? row['이메일'].trim().toLowerCase() : '';
    if (!emailClean) {
        emailClean = `emp${empNumStr}@company.co.kr`;
    } else {
        emailClean = emailClean
            .replace(/\.nt$/, '.net')
            .replace(/\.cm$/, '.com')
            .replace(/\.co\.m$/, '.com')
            .replace(/gmial\.com$/, 'gmail.com')
            .replace(/gmal\.com$/, 'gmail.com');
    }

    // 전화번호 정제
    let phoneRaw = row['전화번호'] ? row['전화번호'].trim() : '';
    let phoneClean = '';
    if (phoneRaw) {
        // 숫자만 남기기
        let nums = phoneRaw.replace(/[^0-9]/g, '');
        // 국가코드 제거 (+8210... -> 8210...)
        if (nums.startsWith('8210')) {
            nums = '0' + nums.slice(2);
        }
        // 10으로 시작하면 0 붙여주기
        if (nums.startsWith('10') && nums.length === 10) {
            nums = '0' + nums;
        }
        // 010-XXXX-XXXX 형식으로 변환
        if (nums.length === 11) {
            phoneClean = `${nums.slice(0, 3)}-${nums.slice(3, 7)}-${nums.slice(7)}`;
        } else if (nums.length === 10) {
            phoneClean = `${nums.slice(0, 3)}-${nums.slice(3, 6)}-${nums.slice(6)}`;
        } else {
            phoneClean = phoneRaw; // 비표준 숫자는 그대로 둠
        }
    }

    // 입사일 정제
    let joinDateRaw = row['입사일'] ? row['입사일'].trim() : '';
    let joinDateClean = '';
    if (joinDateRaw) {
        if (joinDateRaw === '2099-12-31') {
            joinDateClean = ''; // 미래 오타 날짜 비우기
        } else {
            // YYYY.MM.DD, YYYY/MM/DD -> YYYY-MM-DD
            let d = joinDateRaw.replace(/[\.\/]/g, '-').replace(/\s/g, '');
            // YYYY년 MM월 DD일 -> YYYY-MM-DD
            const koDateMatch = d.match(/^(\d{4})년(\d{2})월(\d{2})일$/);
            if (koDateMatch) {
                d = `${koDateMatch[1]}-${koDateMatch[2]}-${koDateMatch[3]}`;
            }
            // MM-DD-YYYY -> YYYY-MM-DD
            const usDateMatch = d.match(/^(\d{2})-(\d{2})-(\d{4})$/);
            if (usDateMatch) {
                d = `${usDateMatch[3]}-${usDateMatch[1]}-${usDateMatch[2]}`;
            }
            // DD-MM-YYYY -> YYYY-MM-DD (예: 14-03-2023)
            // 한국의 날짜 포맷이 아니고, 첫번째가 일(DD), 두번째가 월(MM)인 경우
            const euDateMatch = d.match(/^(\d{2})-(\d{2})-(\d{4})$/);
            // 앞서 usDateMatch에서 처리되었을 수도 있으므로 정밀 매칭
            
            // 일반적인 ISO 형태 YYYY-MM-DD 확인
            if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
                joinDateClean = d;
            } else {
                // 특정 알려진 비표준 포맷 처리
                // 14/03/2023 (일/월/년) -> 2023-03-14
                const slashMatch = joinDateRaw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
                if (slashMatch) {
                    const day = slashMatch[1].padStart(2, '0');
                    const month = slashMatch[2].padStart(2, '0');
                    const year = slashMatch[3];
                    joinDateClean = `${year}-${month}-${day}`;
                } else {
                    joinDateClean = d; // 기본값
                }
            }
        }
    }

    // 부서 정제
    const deptRaw = row['부서'] ? row['부서'].trim() : '';
    const deptClean = deptMap[deptRaw] || '미지정';

    // 직급 정제
    const posRaw = row['직급'] ? row['직급'].trim() : '';
    const posClean = posMap[posRaw] || '미지정';

    // 연봉 정제
    const salRaw = row['연봉(원)'];
    let salClean = '';
    if (salRaw) {
        let salNum = parseInt(salRaw);
        if (!isNaN(salNum)) {
            salNum = Math.abs(salNum); // 음수 양수화
            if (salNum > 0) {
                salClean = salNum.toString();
            }
        }
    }

    cleanedRows.push({
        '사번': empIdClean,
        '이름': nameClean,
        '이메일': emailClean,
        '전화번호': phoneClean,
        '입사일': joinDateClean,
        '부서': deptClean,
        '직급': posClean,
        '연봉(원)': salClean,
        _isTemp: isTempEmpId,
        _originalEmail: row['이메일'] ? row['이메일'].trim().toLowerCase() : ''
    });
});

// 중복 제거 로직
// EMP-9xxx 임시 사번은 동일 이메일을 가진 EMP-0xxx 사번 데이터가 존재하면 필터링(삭제)한다.
const finalRows = [];
const seenEmails = new Set();

// 1단계: 정상 사번 데이터를 먼저 추가하고 seen에 등록
cleanedRows.filter(r => !r._isTemp).forEach(r => {
    finalRows.push(r);
    if (r['이메일']) seenEmails.add(r['이메일']);
});

// 2단계: 임시 사번 데이터 중, 이메일이 seen에 없는 경우만 추가 (혹시나 정상 데이터가 유실되었을 경우를 대비)
cleanedRows.filter(r => r._isTemp).forEach(r => {
    if (!seenEmails.has(r['이메일'])) {
        // 만약 정상 사번이 없는 단독 임시 사번 데이터라면 정상 사번 번호대로 사번을 변경해서 추가해야 할 수 있으나,
        // 여기서는 분석 결과 모든 9000번대 임시 사번은 정상 사번 짝꿍이 있으므로 그냥 필터링됨.
        finalRows.push(r);
        if (r['이메일']) seenEmails.add(r['이메일']);
        console.log(`[경고] 정상 사번 짝꿍이 없는 임시 사번 데이터 유지: ${r['사번']} (${r['이름']})`);
    } else {
        console.log(`[제거] 중복 임시 사번 데이터 제거 완료: ${r['사번']} (${r['이름']})`);
    }
});

// 사번 순으로 정렬 (가독성 향상)
finalRows.sort((a, b) => a['사번'].localeCompare(b['사번']));

// CSV 내용 빌드
const csvHeaders = ['사번', '이름', '이메일', '전화번호', '입사일', '부서', '직급', '연봉(원)'];
const csvContent = [
    csvHeaders.join(','),
    ...finalRows.map(row => csvHeaders.map(h => row[h]).join(','))
].join('\n') + '\n';

fs.writeFileSync(tempCleanedPath, csvContent, 'utf8');
console.log(`\n데이터 정제 성공! 임시 저장 완료: ${tempCleanedPath}`);
console.log(`총 행 수 (정제 전): ${rawRows.length} -> (정제 후): ${finalRows.length}`);
