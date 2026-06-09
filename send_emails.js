const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const dotenv = require('dotenv');

// 1. 환경 변수 로드
const envPath = path.join(__dirname, '.env');
const hasEnv = fs.existsSync(envPath);
if (hasEnv) {
    dotenv.config({ path: envPath });
} else {
    // .env가 없으면 .env.example을 기반으로 더미 데이터 처리
    console.log('\x1b[33m%s\x1b[0m', '[!] .env 파일이 생성되지 않아 모의 테스트 모드(Dry Run)로 강제 전환하여 진행합니다.');
    console.log('\x1b[33m%s\x1b[0m', '    실제 이메일을 발송하려면 .env.example 파일을 .env로 복제한 후 정보를 입력하세요.\n');
}

// 2. 실행 파라미터 파악
const isDryRun = process.argv.includes('--dry-run') || !hasEnv || process.env.EMAIL_USER === 'your_email@gmail.com';
const testArgIndex = process.argv.indexOf('--test');
const testTargetEmail = testArgIndex !== -1 ? process.argv[testArgIndex + 1] : null;

// 3. 메일 템플릿 (HTML 형식)
const HTML_TEMPLATE = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; line-height: 1.6; color: #333333; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; border: 1px solid #e1e8ed; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.05); }
        .header { background: linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%); color: #ffffff; padding: 30px 20px; text-align: center; }
        .header h1 { margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.5px; }
        .content { padding: 40px 30px; background-color: #ffffff; }
        .welcome-msg { font-size: 18px; font-weight: 600; color: #1e293b; margin-bottom: 20px; }
        .card { background-color: #f8fafc; border-left: 4px solid #4f46e5; padding: 20px; border-radius: 4px; margin: 25px 0; }
        .card-title { font-weight: 600; color: #4f46e5; margin-bottom: 10px; font-size: 15px; }
        .info-list { list-style: none; padding: 0; margin: 0; }
        .info-list li { margin-bottom: 8px; font-size: 14px; }
        .info-list strong { color: #475569; width: 80px; display: inline-block; }
        .footer { background-color: #f1f5f9; text-align: center; padding: 20px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
        .btn { display: inline-block; background-color: #4f46e5; color: #ffffff !important; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; margin-top: 20px; font-size: 14px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>신규 패밀리 멤버 환영인사 🌸</h1>
        </div>
        <div class="content">
            <div class="welcome-msg">안녕하세요, {{이름}} {{직급}}님!</div>
            <p>우리 회사의 소중한 신규 일원이 되신 것을 진심으로 환영합니다. 🎉</p>
            <p>{{이름}}님께서 보유하신 뛰어난 역량과 열정이 우리 팀에 엄청난 긍정의 에너지를 불어넣어 줄 것으로 크게 기대하고 있습니다. 업무 시작에 앞서 배정되신 부서 정보를 다시 한번 안내해 드립니다.</p>
            
            <div class="card">
                <div class="card-title">📌 발령 및 계정 정보 안내</div>
                <ul class="info-list">
                    <li><strong>사번:</strong> {{사번}}</li>
                    <li><strong>성명:</strong> {{이름}}</li>
                    <li><strong>발령 부서:</strong> {{부서}}</li>
                    <li><strong>배정 직급:</strong> {{직급}}</li>
                </ul>
            </div>
            
            <p>첫 출근에 지참하실 서류 및 온보딩 안내 가이드는 첨부 파일 혹은 아래 사내 인트라넷 링크에서 확인하실 수 있습니다. 설레는 첫 출발을 함께 축하하며, 앞으로의 성장을 늘 응원하겠습니다!</p>
            <div style="text-align: center;">
                <a href="https://example.com/onboarding" class="btn">사내 온보딩 가이드 바로가기</a>
            </div>
        </div>
        <div class="footer">
            본 메일은 수신전용 메일입니다. 문의 사항이 있으신 경우 인사팀으로 연락 주시기 바랍니다.<br>
            &copy; 2026 주식회사 컴퍼니. All rights reserved.
        </div>
    </div>
</body>
</html>
`;

// 4. 데이터 로드 및 파싱 (dirty_employees.csv는 이미 완벽히 정제됨)
const csvPath = path.join(__dirname, 'dirty_employees.csv');
if (!fs.existsSync(csvPath)) {
    console.error('사원 데이터 파일(dirty_employees.csv)을 찾을 수 없습니다.');
    process.exit(1);
}

const csvContent = fs.readFileSync(csvPath, 'utf8');
const lines = csvContent.split('\n').map(l => l.trim()).filter(l => l.length > 0);
const headers = lines[0].split(',');
const employees = lines.slice(1).map(line => {
    const values = line.split(',');
    const obj = {};
    headers.forEach((h, i) => {
        obj[h] = values[i] || '';
    });
    return obj;
});

// 5. 발송 프로세스 실행
async function run() {
    const delayMs = 1500; // 1.5초 발송 지연시간
    
    console.log('================================================================');
    console.log('                 ✉️  임직원 이메일 전송 시스템                 ');
    console.log('================================================================');
    console.log(`불러온 사원수: ${employees.length}명`);
    console.log(`현재 모드: ${isDryRun ? '\x1b[36m모의 테스트 모드 (Dry Run)\x1b[0m' : '\x1b[31m실제 이메일 발송 모드 (LIVE)\x1b[0m'}`);
    if (testTargetEmail) {
        console.log(`수신자 테스트 한정: ${testTargetEmail}`);
    }
    console.log('================================================================\n');

    let transporter;
    if (!isDryRun) {
        // 실제 발송용 트랜스포터 구성
        const smtpConfig = {
            host: process.env.EMAIL_HOST,
            port: parseInt(process.env.EMAIL_PORT || '465'),
            secure: parseInt(process.env.EMAIL_PORT) === 465, // true for 465, false for other ports
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        };

        // 이메일 서비스 숏컷 사용 시
        if (process.env.EMAIL_SERVICE) {
            smtpConfig.service = process.env.EMAIL_SERVICE;
        }

        transporter = nodemailer.createTransport(smtpConfig);

        // SMTP 접속 테스트
        try {
            await transporter.verify();
            console.log('\x1b[32m%s\x1b[0m', '[✔] SMTP 메일 서버와 연결에 성공하였습니다!');
        } catch (error) {
            console.error('\x1b[31m%s\x1b[0m', '[✘] SMTP 메일 서버 연결에 실패했습니다. 자격 증명을 다시 확인해 주세요.');
            console.error(error.message);
            process.exit(1);
        }
    }

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < employees.length; i++) {
        const emp = employees[i];
        
        // 특정 테스트 이메일 한정 발송 시 필터링
        if (testTargetEmail && emp['이메일'] !== testTargetEmail) {
            continue;
        }

        // 이름이 깨진 마스킹 사용자 혹은 미지정 사용자의 기본 플레이스홀더 처리
        const cleanName = emp['이름'].replace(/\*/g, '◯'); // * 문자를 ◯로 이쁘게 가공해서 발송
        
        // 메일 본문 개인화 치환
        const personalHtml = HTML_TEMPLATE
            .replace(/{{이름}}/g, cleanName)
            .replace(/{{부서}}/g, emp['부서'])
            .replace(/{{직급}}/g, emp['직급'])
            .replace(/{{사번}}/g, emp['사번']);

        const subject = `${process.env.EMAIL_SUBJECT || '[공지] 신규 구성원 안내 및 환영의 인사'} (${cleanName} ${emp['직급'] || '사원'}님)`;
        const fromName = process.env.EMAIL_FROM_NAME || '인사팀';
        const fromAddress = process.env.EMAIL_USER || 'no-reply@company.co.kr';

        if (isDryRun) {
            // 모의 실행 출력
            console.log(`[Dry Run] [${i + 1}/${employees.length}] 사번: ${emp['사번']} | 성명: ${emp['이름']} | 부서: ${emp['부서']} | 직급: ${emp['직급']}`);
            console.log(`          발송 예정 이메일: ${emp['이메일']}`);
            console.log(`          이메일 제목: ${subject}`);
            console.log(`          --------------------------------------------------`);
            successCount++;
        } else {
            // 실제 이메일 전송
            try {
                console.log(`[전송 중] [${i + 1}/${employees.length}] ${emp['이름']}님 (${emp['이메일']}) 메일 발송 중...`);
                await transporter.sendMail({
                    from: `"${fromName}" <${fromAddress}>`,
                    to: emp['이메일'],
                    subject: subject,
                    html: personalHtml
                });
                console.log(`\x1b[32m          [✔] 발송 성공!\x1b[0m`);
                successCount++;
                
                // 스팸 차단을 막기 위한 지연 시간 대기 (마지막 사원은 대기 안 함)
                if (i < employees.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, delayMs));
                }
            } catch (error) {
                console.log(`\x1b[31m          [✘] 발송 실패: ${error.message}\x1b[0m`);
                failCount++;
            }
        }
    }

    console.log('\n================================================================');
    console.log('                         🏁  발송 완료                         ');
    console.log('================================================================');
    console.log(`성공: ${successCount}건 | 실패: ${failCount}건`);
    console.log('================================================================\n');
}

run();
