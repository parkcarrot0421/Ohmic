part(`
        <div class="sort-menu page-only" data-for="projects" id="sortMenu">
          <button class="sort-trigger" id="sortTrigger" type="button" aria-haspopup="listbox" aria-expanded="false"><span id="sortValue">최근 수정순</span><span class="sort-toggle-icon" aria-hidden="true"><i></i><i></i></span></button>
          <ul class="sort-options" id="sortOptions" role="listbox" aria-label="정렬 방식">
            <li><button class="sort-option active" type="button" role="option" aria-selected="true" data-sort="recent">최근 수정순</button></li>
            <li><button class="sort-option" type="button" role="option" aria-selected="false" data-sort="name">이름순</button></li>
          </ul>
        </div>
`);
