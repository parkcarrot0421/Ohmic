part(`
                <div class="code-box">
                  <div class="code-gutter" aria-hidden="true"><div id="codeNums"></div><div id="codeMarks"></div></div>
                  <div class="code-area">
                    <pre class="code-mk" aria-hidden="true"><code id="codeMk"></code></pre>
                    <pre class="code-hl" aria-hidden="true"><code id="codeHl"></code></pre>
                    <textarea class="code-ed" id="codeEd" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" aria-label="코드 편집기" aria-describedby="codeHint"></textarea>
                    <div class="ac" id="codeAc" role="listbox" aria-label="자동완성"></div>
                    <div class="code-tip" id="codeTip" role="tooltip"></div>
                  </div>
                  <div class="code-find" id="codeFind" role="search" hidden>
                    <input id="fdQ" type="text" placeholder="찾기" aria-label="찾기" autocomplete="off" spellcheck="false">
                    <input id="fdR" type="text" placeholder="바꾸기" aria-label="바꾸기" autocomplete="off" spellcheck="false">
                    <span id="fdCount" aria-live="polite"></span>
                    <button type="button" id="fdPrev" aria-label="이전">↑</button><button type="button" id="fdNext" aria-label="다음">↓</button>
                    <button type="button" id="fdRep">바꿈</button><button type="button" id="fdAll">모두</button><button type="button" id="fdX" aria-label="닫기">×</button>
                  </div>
                </div>
`);
