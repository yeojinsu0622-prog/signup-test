(function () {
  "use strict";

  var PAGE_SIZE = 10;      /* 한 페이지에 보여줄 글 수 */
  var PAGE_WINDOW = 5;     /* 아래쪽에 한 번에 보여줄 페이지 번호 수 */

  Auth.setupHeader();

  var rows = document.getElementById("post-rows");
  var emptyNotice = document.getElementById("empty-notice");
  var pagination = document.getElementById("pagination");
  var result = document.getElementById("result");

  function showResult(message) {
    result.textContent = message;
    result.className = "result failure";
  }

  /* 날짜를 2026-12-22 형태로 만들기 */
  function formatDate(isoText) {
    var date = new Date(isoText);
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + month + "-" + day;
  }

  /* 주소의 ?page=숫자 에서 현재 페이지 번호 꺼내기 */
  function getCurrentPage() {
    var value = new URLSearchParams(window.location.search).get("page");
    var number = /^[0-9]+$/.test(value || "") ? parseInt(value, 10) : 1;
    return number >= 1 ? number : 1;
  }

  function createCell(text, className) {
    var cell = document.createElement("td");
    cell.className = className;
    cell.textContent = text;
    return cell;
  }

  /* 표 그리기 (글 내용은 textContent로만 넣어 안전하게 처리) */
  function renderRows(posts) {
    rows.textContent = "";

    posts.forEach(function (post) {
      var row = document.createElement("tr");

      var titleCell = document.createElement("td");
      titleCell.className = "col-title";
      var link = document.createElement("a");
      link.href = "post.html?id=" + encodeURIComponent(post.id);
      link.textContent = post.title;
      titleCell.appendChild(link);

      row.appendChild(createCell(formatDate(post.created_at), "col-date"));
      row.appendChild(titleCell);
      row.appendChild(createCell(post.author_name, "col-author"));
      row.appendChild(createCell(String(post.view_count), "col-views"));
      rows.appendChild(row);
    });
  }

  function createPageLink(label, page, isCurrent, ariaLabel) {
    var element;
    if (isCurrent) {
      element = document.createElement("span");
      element.className = "page-item current";
      element.setAttribute("aria-current", "page");
    } else {
      element = document.createElement("a");
      element.className = "page-item";
      element.href = "index.html?page=" + page;
    }
    if (ariaLabel) {
      element.setAttribute("aria-label", ariaLabel);
    }
    element.textContent = label;
    return element;
  }

  /* 표 아래 페이지 이동 막대 그리기 */
  function renderPagination(currentPage, totalPages) {
    pagination.textContent = "";
    if (totalPages < 1) {
      return;
    }

    var start = Math.max(1, currentPage - Math.floor(PAGE_WINDOW / 2));
    var end = Math.min(totalPages, start + PAGE_WINDOW - 1);
    start = Math.max(1, end - PAGE_WINDOW + 1);

    if (currentPage > 1) {
      pagination.appendChild(createPageLink("이전", currentPage - 1, false, "이전 페이지"));
    }
    for (var page = start; page <= end; page++) {
      pagination.appendChild(createPageLink(String(page), page, page === currentPage,
        page + "페이지"));
    }
    if (currentPage < totalPages) {
      pagination.appendChild(createPageLink("다음", currentPage + 1, false, "다음 페이지"));
    }
  }

  function loadPosts() {
    var currentPage = getCurrentPage();
    var offset = (currentPage - 1) * PAGE_SIZE;
    var path = "/rest/v1/posts?select=id,title,author_name,created_at,view_count" +
               "&order=created_at.desc,id.desc&limit=" + PAGE_SIZE + "&offset=" + offset;

    Auth.api(path, { allowAnonymous: true, prefer: "count=exact" })
      .then(function (response) {
        /* 없는 페이지 번호(범위 밖)를 열었을 때는 첫 페이지로 이동 */
        if (response.status === 416 && currentPage > 1) {
          window.location.replace("index.html");
          return;
        }
        if (!response.ok) {
          showResult("글 목록을 불러오지 못했습니다. (SQL 설정을 마쳤는지 확인해 주세요)");
          return;
        }

        /* 응답 머리말(예: 10-19/30)에서 전체 글 수 꺼내기 */
        var total = parseInt((response.range || "").split("/")[1], 10);
        if (isNaN(total)) {
          total = response.data.length;
        }
        var totalPages = Math.ceil(total / PAGE_SIZE);

        emptyNotice.hidden = total > 0;
        renderRows(response.data);
        renderPagination(currentPage, totalPages);
      })
      .catch(function () {
        showResult("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.");
      });
  }

  loadPosts();
})();
