(function () {
  "use strict";

  /* 로그인하지 않았으면 로그인 페이지로 이동 */
  if (!Auth.requireLogin()) {
    return;
  }
  Auth.setupHeader();

  var form = document.getElementById("post-form");
  var titleInput = document.getElementById("title");
  var contentInput = document.getElementById("content");
  var titleError = document.getElementById("title-error");
  var contentError = document.getElementById("content-error");
  var submitButton = document.getElementById("submit-button");
  var result = document.getElementById("result");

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
          window.location.replace("index.html");
        } else {
          showResult("글 등록에 실패했습니다.", false);
          submitButton.disabled = false;
          submitButton.textContent = "등록하기";
          result.focus();
        }
      })
      .catch(function () {
        showResult("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.", false);
        submitButton.disabled = false;
        submitButton.textContent = "등록하기";
        result.focus();
      });
  });
})();
