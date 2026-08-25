<div align="center">

# PDF 정리함

**PDF를 눈으로 확인하고, 끌어서 순서를 바꾸고, 필요 없는 페이지를 지운 뒤 하나로 저장하세요.**

설치 · 로그인 · 서버 업로드 없이 압축을 풀고 `offline/index.html`을 열어 사용하는 오프라인 PDF 편집 도구입니다.

<p>
  <a href="https://github.com/obundh/local-pdf-organizer/releases/latest"><img alt="최신 버전" src="https://img.shields.io/github/v/release/obundh/local-pdf-organizer?style=flat-square&amp;label=%EC%B5%9C%EC%8B%A0%20%EB%B2%84%EC%A0%84&amp;color=95ba25"></a>
  <a href="LICENSE.txt"><img alt="라이선스" src="https://img.shields.io/github/license/obundh/local-pdf-organizer?style=flat-square&amp;label=%EB%9D%BC%EC%9D%B4%EC%84%A0%EC%8A%A4&amp;color=172118"></a>
  <img alt="오프라인 실행" src="https://img.shields.io/badge/%EC%8B%A4%ED%96%89-%EC%98%A4%ED%94%84%EB%9D%BC%EC%9D%B8-c8f04c?style=flat-square&amp;labelColor=172118">
</p>

<h2>다운로드는 아래 버튼으로 시작하세요</h2>

<p>
  <a href="https://github.com/obundh/local-pdf-organizer/releases/download/v0.1.3/PDF-organizer-offline-v0.1.3.zip"><img alt="최신 ZIP 바로 다운로드" src="https://img.shields.io/badge/%EC%B5%9C%EC%8B%A0_ZIP-%EB%B0%94%EB%A1%9C_%EB%8B%A4%EC%9A%B4%EB%A1%9C%EB%93%9C-c8f04c?style=for-the-badge&amp;logo=github&amp;logoColor=c8f04c&amp;labelColor=172118"></a>
</p>

<p>
  <strong><a href="https://github.com/obundh/local-pdf-organizer/releases/download/v0.1.3/PDF-organizer-offline-v0.1.3.zip">최신 ZIP 다운로드</a></strong> ·
  <strong><a href="#처음-사용하는-분은-여기부터">처음부터 따라 하는 설명</a></strong> ·
  <strong><a href="docs/사용설명서.md">자세한 사용설명서</a></strong>
</p>

</div>

![PDF 정리함 실제 편집 화면](docs/assets/pdf-organizer-editor.png)

> 저장소 전체를 받을 필요가 없습니다. 위의 **최신 ZIP — 바로 다운로드** 버튼을 누르는 방법이 가장 쉽습니다.

## 처음 사용하는 분은 여기부터

### 1. ZIP 파일 받기

위의 초록색 **최신 ZIP — 바로 다운로드** 버튼을 누릅니다. 다운로드가 시작되면 브라우저의 `다운로드` 폴더에 ZIP 파일이 저장됩니다.

버튼이 작동하지 않으면 [v0.1.3 다운로드 페이지](https://github.com/obundh/local-pdf-organizer/releases/tag/v0.1.3)를 열고, 화면 아래 `Assets`에서 초록색으로 표시한 **PDF-organizer-offline-v0.1.3.zip**을 누르세요.

![GitHub 릴리스 화면에서 ZIP 받는 위치](docs/assets/github-release-download.png)

> `Source code (zip)`이 아니라 이름에 **PDF-organizer-offline**이 들어간 파일을 받으면 됩니다.

### 2. 압축 풀기

다운로드한 `PDF-organizer-offline-v0.1.3.zip`을 찾습니다.

- **Windows:** ZIP을 마우스 오른쪽 버튼으로 누르고 `압축 풀기` 또는 `모두 압축 풀기`를 선택합니다.
- **macOS:** ZIP을 더블클릭합니다.

압축을 풀면 다음처럼 `offline` 폴더가 보입니다. 맨 위 폴더 이름은 압축을 푸는 프로그램에 따라 조금 다를 수 있습니다.

```text
PDF-organizer-offline-v0.1.3
└─ offline
   ├─ index.html       ← 이 파일을 엽니다
   ├─ pdf-tool.js
   ├─ style.css
   ├─ examples
   └─ docs
```

ZIP 안에서 바로 실행하지 말고 **먼저 압축을 완전히 풀어 주세요.** `index.html`만 따로 옮기지 말고 `offline` 폴더 전체를 그대로 두세요.

### 3. PDF 정리함 열기

압축을 푼 폴더에서 `offline` → `index.html`을 차례로 엽니다.

- **Windows:** `index.html`을 더블클릭합니다. 열리지 않으면 마우스 오른쪽 버튼 → `연결 프로그램` → **Chrome**, **Edge** 또는 **Firefox**를 선택합니다.
- **macOS:** `index.html`을 `Control` 키를 누른 채 클릭하고 `다음으로 열기` → **Chrome** 또는 **Firefox**를 선택합니다.
- 인터넷 연결이나 프로그램 설치는 필요하지 않습니다.
- Windows에서 파일 종류가 숨겨져 있으면 이름이 `index`로만 보일 수도 있습니다.

정상적으로 열리면 아래 화면이 나옵니다.

![PDF 정리함 시작 화면](docs/assets/pdf-organizer-home.png)

### 4. 내 PDF 선택하기

`PDF 파일 선택`을 누르고 정리할 PDF를 고릅니다. 파일을 점선 상자 안으로 끌어다 놓아도 됩니다.

내 파일을 쓰기 전에 시험해 보고 싶다면 아래쪽의 `프로젝트 브리프`, `회의 노트`, `미니 카탈로그` 중 하나를 누르세요.

### 5. 순서 변경·삭제·저장하기

![PDF 페이지 순서 변경, 삭제, 추가, 저장 버튼 안내](docs/assets/pdf-organizer-editor-guide.png)

| 하고 싶은 일 | 누를 곳 |
| --- | --- |
| 페이지 크게 보기 | 왼쪽의 작은 페이지를 한 번 누릅니다. |
| 순서 바꾸기 | 왼쪽의 작은 페이지를 마우스로 잡아 원하는 위치까지 끕니다. |
| 페이지 지우기 | 작은 페이지 오른쪽 위의 휴지통을 누릅니다. 우클릭 후 삭제해도 됩니다. |
| PDF 더 넣기 | 오른쪽 위 `PDF 추가`, 왼쪽의 작은 `+`, 또는 목록 아래 `PDF 더 추가`를 누릅니다. |
| 완성된 PDF 받기 | 아래쪽 파일명을 확인하고 `PDF 저장`을 누릅니다. |

원본 PDF는 바뀌지 않습니다. 정리한 결과는 새로운 PDF 파일로 다운로드됩니다.

## GitHub 저장소 전체를 받는 방법

개발 파일까지 전부 받고 싶을 때만 사용하세요. 일반 사용자는 위의 **최신 ZIP — 바로 다운로드** 버튼이 더 간단합니다.

1. 저장소 위쪽의 초록색 `Code` 버튼을 누릅니다.
2. 열린 메뉴 맨 아래의 `Download ZIP`을 누릅니다.
3. 받은 ZIP을 완전히 압축 해제합니다.
4. 압축을 푼 폴더에서 `offline/index.html`을 더블클릭합니다.

![GitHub Code 메뉴에서 Download ZIP 찾는 위치](docs/assets/github-download-code.png)

## 어떤 기능이 있나요?

| 기능 | 쉬운 설명 |
| --- | --- |
| 실제 페이지 미리보기 | 파일명만 보여 주지 않고 PDF의 실제 페이지를 보여 줍니다. |
| 드래그 순서 변경 | 왼쪽 페이지를 위아래로 끌어서 순서를 바꿉니다. |
| 여러 PDF 합치기 | `+` 버튼으로 PDF를 계속 추가해 한 파일로 만듭니다. |
| 페이지 삭제 | 휴지통이나 마우스 우클릭으로 필요 없는 페이지만 뺍니다. |
| 새 PDF 저장 | 현재 화면의 페이지 순서 그대로 새 PDF를 다운로드합니다. |
| 예시 PDF 3개 | 내 파일 없이도 모든 기능을 바로 시험할 수 있습니다. |

페이지 목록이 준비되면 편집 화면부터 먼저 엽니다. 큰 미리보기와 화면에 보이는 작은 미리보기를 우선 만들기 때문에 모든 페이지가 완성될 때까지 기다릴 필요가 없습니다.

## “파일 읽는 중”은 업로드가 아닙니다

선택한 PDF는 서버로 보내지 않습니다. 화면에 표시되는 진행 단계는 내 컴퓨터의 파일을 현재 브라우저에서 여는 과정입니다.

1. `파일 확인 중` — PDF 파일인지 확인합니다.
2. `파일 읽는 중` — 내 디스크에서 브라우저 메모리로 읽습니다.
3. `페이지 정보 읽는 중` — 페이지 수와 순서를 읽습니다.
4. `편집 화면 여는 중` — 바로 편집할 수 있도록 화면을 준비합니다.

일반적인 PDF는 페이지 목록을 먼저 열고, 큰 미리보기와 작은 미리보기는 이어서 생성합니다. 페이지 정보를 읽지 못하는 파일도 무한 대기하지 않고 20초 후 안내를 표시합니다.

## 지원 범위

| 항목 | 제한 |
| --- | ---: |
| PDF 한 파일 | 최대 100MB |
| 불러온 파일 전체 | 최대 200MB |
| 파일 수 | 최대 50개 |
| 전체 페이지 | 최대 1,000페이지 |

- 암호 입력이 필요한 PDF와 DRM 문서는 지원하지 않습니다.
- 폼, 주석, 첨부파일은 편집 대상이 아니며 새 PDF에 보존되지 않을 수 있습니다.

## 저작권과 라이선스

본인이 만들었거나 소유한 PDF, 또는 이용·수정 허가를 받은 PDF만 처리해 주세요. 프로그램의 MIT 라이선스가 입력 PDF의 저작권이나 이용 권한까지 제공하는 것은 아닙니다.

- 프로젝트 코드: [MIT License](LICENSE.txt)
- PDF.js: Apache-2.0
- pdf-lib: MIT
- 전체 고지: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)

<details>
<summary><strong>개발자로 실행하기</strong></summary>

Node.js 22.13 이상이 필요합니다.

```bash
npm install
npm run dev
```

오프라인 배포본 생성과 전체 검증:

```bash
npm run build:offline
npm test
npm run lint
```

</details>

---

문제가 생기면 [사용설명서의 문제 해결](docs/사용설명서.md#12-문제-해결)을 확인하거나 [GitHub Issues](https://github.com/obundh/local-pdf-organizer/issues)에 파일의 개인정보를 제외한 증상을 남겨 주세요.
