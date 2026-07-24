import Script from "next/script";

export default function Home() {
  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#" aria-label="PDF 정리함 홈">
          <span className="brandMark">P</span>
          <span>PDF 정리함</span>
        </a>
        <div className="privacyBadge">
          <span className="privacyDot" aria-hidden="true" />
          로컬 전용 · 외부 전송 없음
        </div>
      </header>

      <section className="hero">
        <p className="eyebrow">PRIVATE · VISUAL · OFFLINE</p>
        <h1><em>PDF 정리함</em></h1>
        <p className="heroCopy">
          미리보기를 끌어 순서를 바꾸고, 필요 없는 페이지를 지운 뒤 하나의 PDF로 저장하세요.
          <br className="desktopBreak" /> 모든 처리는 이 브라우저 안에서만 이루어집니다.
        </p>
      </section>

      <section className="workspace" aria-label="PDF 편집 작업공간">
        <div className="uploadPanel" id="dropZone">
          <input id="fileInput" type="file" accept="application/pdf,.pdf" multiple hidden />
          <div className="uploadIcon" aria-hidden="true"><span>＋</span></div>
          <h2>PDF 파일을 여기에 놓으세요</h2>
          <p>여러 파일을 한 번에 선택할 수 있습니다 · 최대 100MB/파일</p>
          <button className="primaryButton" id="chooseButton" type="button">PDF 파일 선택</button>
          <span className="uploadSafety">파일은 서버에 업로드되지 않습니다</span>
          <div className="sampleChooser">
            <span>파일 없이 시험하기</span>
            <div className="sampleButtons">
              <button type="button" data-sample-pdf="project">프로젝트 브리프 <small>3p</small></button>
              <button type="button" data-sample-pdf="meeting">회의 노트 <small>4p</small></button>
              <button type="button" data-sample-pdf="catalog">미니 카탈로그 <small>3p</small></button>
            </div>
          </div>
        </div>

        <div className="editor" id="editor" hidden>
          <div className="editorTopbar">
            <div>
              <p className="sectionLabel">LOCAL PDF WORKSPACE</p>
              <h2><span id="pageCount">0</span>개 페이지 정리 중</h2>
            </div>
            <div className="backgroundBadge" id="backgroundBadge">
              <span className="activityDot" aria-hidden="true" />
              <span id="backgroundText">보이는 미리보기부터 생성</span>
            </div>
            <div className="toolbar">
              <button className="addButton" id="addButton" type="button"><span>＋</span> PDF 추가</button>
              <button className="quietButton danger" id="clearButton" type="button">모두 비우기</button>
            </div>
          </div>

          <div className="editorShell">
            <aside className="thumbnailPane" aria-label="페이지 미리보기 및 순서 변경">
              <div className="paneHeader">
                <div>
                  <strong>페이지</strong>
                  <span>끌어서 순서 변경</span>
                </div>
                <button className="compactAdd" id="compactAddButton" type="button" aria-label="PDF 파일 추가">＋</button>
              </div>
              <div className="pageList" id="pageGrid" role="list" aria-label="PDF 페이지 목록" />
              <button className="addTile" id="addTileButton" type="button">
                <span>＋</span>
                PDF 더 추가
              </button>
            </aside>

            <section className="previewPane" aria-label="선택한 PDF 페이지 미리보기">
              <div className="previewHeader">
                <div className="selectedMeta">
                  <strong id="selectedFileName">페이지를 선택하세요</strong>
                  <span id="selectedPageLabel">미리보기</span>
                </div>
                <div className="safeRenderBadge"><span aria-hidden="true">✓</span> 캔버스 전용</div>
              </div>
              <div className="previewStage" id="previewStage">
                <div className="previewLoading" id="previewLoading">페이지를 렌더링하는 중…</div>
                <canvas id="mainPreview" aria-label="선택한 PDF 페이지" />
              </div>
              <p className="previewNotice">
                PDF의 스크립트·폼·첨부파일은 실행하지 않으며, 저장본에서는 제거합니다.
              </p>
            </section>
          </div>

          <div className="exportBar">
            <div className="outputName">
              <label htmlFor="outputName">저장 파일명</label>
              <div><input id="outputName" defaultValue="정리된_문서" maxLength={120} /><span>.pdf</span></div>
            </div>
            <div className="exportSummary">
              <span id="fileSummary">파일 0개</span>
              <span className="summaryDot">·</span>
              <span>활성 콘텐츠 제거</span>
            </div>
            <button className="downloadButton" id="downloadButton" type="button">활성 콘텐츠 제거 후 저장</button>
          </div>
        </div>

        <div className="status" id="status" role="status" aria-live="polite" hidden />
      </section>

      <section className="capabilityGuide" aria-labelledby="capabilityTitle">
        <div className="capabilityIntro">
          <p className="sectionLabel">AVAILABLE NOW</p>
          <h2 id="capabilityTitle">가능한 작업</h2>
          <p>페이지 목록이 준비되면 바로 편집할 수 있습니다. 큰 미리보기와 나머지 썸네일은 필요한 순서대로 뒤에서 생성됩니다.</p>
        </div>
        <div className="capabilityItems">
          <article><span>01</span><strong>실제 페이지 확인</strong><small>큰 화면과 왼쪽 미리보기</small></article>
          <article><span>02</span><strong>순서 변경</strong><small>미리보기를 위아래로 끌기</small></article>
          <article><span>03</span><strong>PDF 추가</strong><small>＋ 버튼으로 여러 파일 합치기</small></article>
          <article><span>04</span><strong>페이지 삭제</strong><small>휴지통 또는 마우스 우클릭</small></article>
          <article><span>05</span><strong>새 PDF 저장</strong><small>활성 콘텐츠를 제외하고 저장</small></article>
        </div>
      </section>

      <div className="processingOverlay" id="processingOverlay" role="dialog" aria-modal="true" aria-labelledby="processingTitle" hidden>
        <div className="processingCard">
          <div className="orbitalLoader" aria-hidden="true">
            <span className="orbCore" />
            <span className="orbSatellite" />
          </div>
          <p className="processingEyebrow">LOCAL PROCESSING</p>
          <h2 id="processingTitle">PDF 파일을 읽는 중…</h2>
          <p className="processingDetail" id="processingDetail">선택한 파일을 브라우저 메모리로 불러오고 있습니다.</p>
          <div className="processingProgress" id="processingProgress" role="progressbar" aria-label="PDF 처리 진행률" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
            <span id="processingProgressBar" />
          </div>
          <div className="processingMeta">
            <span id="processingStep">준비 중…</span>
            <strong id="processingPercent">0%</strong>
          </div>
          <p className="processingPrivacy"><span aria-hidden="true">●</span> 파일은 외부로 전송되지 않습니다</p>
        </div>
      </div>

      <p className="legalNote">
        본인이 소유하거나 수정 권한을 받은 문서만 처리하세요. 이 도구의 MIT 라이선스는 입력 PDF의 이용·수정 권리를 부여하지 않으며, 암호나 DRM을 우회하지 않습니다.
      </p>

      <section className="assurances" aria-label="개인정보 및 보안 안내">
        <article><span className="assuranceNumber">01</span><h3>네트워크 전송 차단</h3><p>문서는 브라우저 메모리에서만 처리되고 서버나 분석 서비스로 전송되지 않습니다.</p></article>
        <article><span className="assuranceNumber">02</span><h3>수동적 이미지 렌더링</h3><p>미리보기는 페이지만 캔버스로 그리며 PDF 내부 스크립트와 링크를 실행하지 않습니다.</p></article>
        <article><span className="assuranceNumber">03</span><h3>활성 콘텐츠 최소화</h3><p>원본은 수정하지 않고 스크립트, 폼, 주석, 첨부파일을 제외한 새 PDF를 만듭니다.</p></article>
      </section>

      <footer><span>PDF 정리함</span><span>PDF.js (Apache-2.0) · pdf-lib (MIT)</span></footer>

      <div className="contextMenu" id="contextMenu" role="menu" hidden>
        <button id="contextDelete" type="button" role="menuitem">
          <span className="trashIcon" aria-hidden="true" /> 이 페이지 삭제
        </button>
      </div>
      <Script src="/pdf-tool.js" strategy="afterInteractive" />
    </main>
  );
}
