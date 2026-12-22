(function () {
  "use strict";

  /*
   * 로그인 후 돌아갈 곳: 주소의 ?next=product.html?id=3 같은 값.
   * 같은 사이트 안의 .html 페이지만 허용합니다. (다른 사이트로 보내는 것을 막기 위해)
   */
  function getNextPage() {
    var next = new URLSearchParams(window.location.search).get("next") || "";
    return /^[a-z0-9_-]+\.html(\?[a-zA-Z0-9=&_-]*)?$/.test(next) ? next : "index.html";
  }

  /* 이미 로그인되어 있으면 원래 가려던 페이지로 이동 */
  if (Auth.getSession()) {
    window.location.replace(getNextPage());
    return;
  }

  var form = document.getElementById("login-form");
  var emailInput = document.getElementById("email");
  var passwordInput = document.getElementById("password");
  var submitButton = document.getElementById("submit-button");
  var result = document.getElementById("result");
  var emailError = document.getElementById("email-error");
  var passwordError = document.getElementById("password-error");

  function showError(input, box, message) {
    box.textContent = message;
    box.hidden = false;
    input.setAttribute("aria-invalid", "true");
  }

  function clearErrors() {
    emailInput.removeAttribute("aria-invalid");
    passwordInput.removeAttribute("aria-invalid");
    emailError.hidden = true;
    passwordError.hidden = true;
    result.textContent = "";
    result.className = "result";
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearErrors();

    var firstInvalid = null;
    if (!emailInput.value || !emailInput.checkValidity()) {
      showError(emailInput, emailError, "올바른 이메일 주소를 입력해 주세요.");
      firstInvalid = emailInput;
    }
    if (!passwordInput.value) {
      showError(passwordInput, passwordError, "비밀번호를 입력해 주세요.");
      firstInvalid = firstInvalid || passwordInput;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "로그인 중...";

    Auth.login(emailInput.value.trim(), passwordInput.value)
      .then(function () {
        /* 관리자 계정이면 회원 관리 화면으로, 일반 회원이면 게시판으로 이동 */
        return Auth.api("/rest/v1/rpc/is_admin", {
          method: "POST",
          body: {},
          allowAnonymous: true
        }).then(function (response) {
          return response.ok && response.data === true;
        }).catch(function () {
          return false;
        });
      })
      .then(function (isAdmin) {
        window.location.replace(isAdmin ? "admin.html" : getNextPage());
      })
      .catch(function (error) {
        result.textContent = error.message || "서버에 연결하지 못했습니다.";
        result.className = "result failure";
        submitButton.disabled = false;
        submitButton.textContent = "로그인";
        result.focus();
      });
  });
})();
