# AI Home-Gym - 인공지능 홈트레이닝

AI 기반 실시간 자세 분석으로 집에서 효과적인 홈트레이닝을 경험하세요.

## 프로젝트 소개

AI Home-Gym은 TensorFlow.js와 MoveNet 모델을 활용하여 웹캠을 통해 사용자의 운동 자세를 실시간으로 분석하고 피드백을 제공하는 홈트레이닝 웹 애플리케이션입니다.

## 주요 기능

- **실시간 자세 분석**: AI가 웹캠을 통해 운동 자세를 실시간으로 분석
- **다양한 운동 지원**: 스쿼트, 런지, 푸쉬업 등 다양한 운동 제공
- **자세 피드백**: 올바른 자세를 위한 실시간 피드백 제공
- **운동 횟수 카운팅**: 자동으로 운동 횟수를 측정
- **점수 시스템**: 자세의 정확도에 따른 점수 제공
- **진행률 표시**: 운동 진행 상황을 시각적으로 표시

## 기술 스택

- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **AI/ML**: TensorFlow.js, MoveNet Pose Detection Model
- **배포**: Cloudflare Pages

## 로컬 실행 방법

### 방법 1: 브라우저에서 직접 열기

1. 프로젝트 폴더로 이동
2. `index.html` 파일을 더블클릭하여 브라우저에서 열기

> 참고: 일부 브라우저에서는 보안 정책으로 인해 카메라 접근이 제한될 수 있습니다.

### 방법 2: Live Server 사용 (권장)

1. VS Code에서 프로젝트 폴더 열기
2. Live Server 확장 프로그램 설치
3. `index.html` 파일 우클릭 후 "Open with Live Server" 선택
4. 브라우저에서 `http://localhost:5500` 접속

### 방법 3: Python HTTP Server

```bash
# Python 3
python -m http.server 8000

# 브라우저에서 http://localhost:8000 접속
```

## Cloudflare Pages 배포 방법

### 1. GitHub 저장소 연결

1. [Cloudflare Dashboard](https://dash.cloudflare.com/)에 로그인
2. **Workers & Pages** > **Create application** > **Pages** 선택
3. **Connect to Git** 클릭
4. GitHub 계정 연결 및 저장소 선택

### 2. 빌드 설정

- **Framework preset**: None
- **Build command**: (비워두기)
- **Build output directory**: `/` 또는 `.`

### 3. 배포

1. **Save and Deploy** 클릭
2. 배포 완료 후 `*.pages.dev` 도메인으로 접속 가능

### 4. 커스텀 도메인 설정 (선택사항)

1. **Custom domains** 탭에서 도메인 추가
2. DNS 설정 완료 후 SSL 자동 적용

## 프로젝트 구조

```
AI-Home-Gym/
├── index.html          # 메인 HTML 파일
├── css/
│   └── style.css       # 스타일시트
├── js/
│   ├── app.js          # 메인 애플리케이션 로직
│   ├── poseDetection.js # 자세 감지 모듈
│   └── exerciseAnalysis.js # 운동 분석 모듈
├── assets/             # 이미지 및 리소스
├── _headers            # Cloudflare Pages 헤더 설정
├── robots.txt          # 검색엔진 크롤러 설정
├── sitemap.xml         # 사이트맵
└── README.md           # 프로젝트 문서
```

## 라이선스

MIT License

Copyright (c) 2024 AI Home-Gym

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
