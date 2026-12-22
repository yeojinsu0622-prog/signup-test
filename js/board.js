(function () {
  "use strict";

  Auth.setupHeader();

  var writeButton = document.getElementById("write-button");
  var writeSection = document.getElementById("write-section");

  /* 글쓰기 버튼: 로그인 안 했으면 로그인 페이지로, 했으면 글쓰기 칸을 열고 닫음 */
  writeButton.addEventListener("click", function () {
    if (!Auth.getSession()) {
      window.location.href = "login.html";
      return;
    }
    var willOpen = writeSection.hidden;
    writeSection.hidden = !willOpen;
    writeButton.setAttribute("aria-expanded", String(willOpen));
    if (willOpen) {
      document.getElementById("title").focus();
    }
  });

  var form = document.getElementById("post-form");
  var titleInput = document.getElementById("title");
  var contentInput = document.getElementById("content");
  var titleError = document.getElementById("title-error");
  var contentError = document.getElementById("content-error");
  var submitButton = document.getElementById("submit-button");
  var result = document.getElementById("result");
  var list = document.getElementById("post-list");
  var emptyNotice = document.getElementById("empty-notice");

  function formatDate(isoText) {
    return new Date(isoText).toLocaleString("ko-KR");
  }

  function showResult(message, isSuccess) {
    result.textContent = message;
    result.className = "result " + (isSuccess ? "success" : "failure");
  }

  function showError(input, box, message) {
    box.textContent = message;
    box.hidden = false;
    input.setAttribute("aria-invalid", "true");
  }

  function clearErrors() {
    titleInput.removeAttribute("aria-invalid");
    contentInput.removeAttribute("aria-invalid");
    titleError.hidden = true;
    contentError.hidden = true;
    result.textContent = "";
    result.className = "result";
  }

  /* 글 목록 그리기 (글 내용은 textContent로만 넣어 안전하게 처리) */
  function renderList(posts) {
    list.textContent = "";
    emptyNotice.hidden = posts.length > 0;

    posts.forEach(function (post) {
      var item = document.createElement("li");

      var link = document.createElement("a");
      link.href = "post.html?id=" + encodeURIComponent(post.id);
      link.textContent = post.title;

      var meta = document.createElement("span");
      meta.className = "meta";
      meta.textContent = post.author_name + " · " + formatDate(post.created_at);

      item.appendChild(link);
      item.appendChild(meta);
      list.appendChild(item);
    });
  }

  function loadPosts() {
    Auth.api("/rest/v1/posts?select=id,title,author_name,created_at&order=created_at.desc&limit=50",
             { allowAnonymous: true })
      .then(function (response) {
        if (response.ok) {
          renderList(response.data);
        } else {
          showResult("글 목록을 불러오지 못했습니다. (표가 만들어졌는지 확인해 주세요)", false);
        }
      })
      .catch(function () {
        showResult("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.", false);
      });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearErrors();

    var title = titleInput.value.trim();
    var content = contentInput.value.trim();
    var firstInvalid = null;

    if (!title) {
      showError(titleInput, titleError, "제목을 입력해 주세요.");
      firstInvalid = titleInput;
    }
    if (!content) {
      showError(contentInput, contentError, "내용을 입력해 주세요.");
      firstInvalid = firstInvalid || contentInput;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "등록 중...";

    Auth.api("/rest/v1/posts", {
      method: "POST",
      prefer: "return=minimal",
      body: {
        title: title,
        content: content,
        author_name: Auth.getSession().nickname
      }
    })
      .then(function (response) {
        if (response.ok) {
          form.reset();
          writeSection.hidden = true;
          writeButton.setAttribute("aria-expanded", "false");
          showResult("글이 등록되었습니다.", true);
          loadPosts();
        } else {
          showResult("글 등록에 실패했습니다.", false);
        }
      })
      .catch(function () {
        showResult("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.", false);
      })
      .then(function () {
        submitButton.disabled = false;
        submitButton.textContent = "등록하기";
        result.focus();
      });
  });

  loadPosts();
})();
