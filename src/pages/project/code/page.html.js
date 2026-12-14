part(`
          <div class="tabpanel" id="panel-code" role="tabpanel" aria-labelledby="tab-code" hidden>
            <div class="code-layout">
              <div class="code-main">
@@include pages/project/code/toolbar.html
@@include pages/project/code/editor/editor.html
                <div class="code-status"><span id="codeHint">⌘S 저장 · ⌘F 찾기 · ⌘/ 주석</span><span><span id="codePos">줄 1, 열 1</span> · <span id="codeCount">0자</span></span></div>
@@include pages/project/code/compiler/compiler.html
              </div>
@@include pages/project/code/helper/panel.html
            </div>
          </div>
`);
