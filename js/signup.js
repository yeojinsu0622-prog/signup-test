(function () {
  "use strict";

  var form = document.getElementById("signup-form");
  var emailInput = document.getElementById("email");
  var nicknameInput = document.getElementById("nickname");
  var passwordInput = document.getElementById("password");
  var confirmInput = document.getElementById("password-confirm");
  var submitButton = document.getElementById("submit-button");
  var result = document.getElementById("result");

  var errorBoxes = {
    email: document.getElementById("email-error"),
    nickname: document.getElementById("nickname-error"),
    password: document.getElementById("password-error"),
    confirm: document.getElementById("confirm-error")
  };

  /* 오류 문구 표시 / 지우기 */
  function showError(input, box, message) {
    box.textContent = message;
    box.hidden = false;
    input.setAttribute("aria-invalid", "true");
  }

  function clearErrors() {
    [emailInput, nicknameInput, passwordInput, confirmInput].forEach(function (input) {
      input.removeAttribute("aria-invalid");
    });
    Object.keys(errorBoxes).forEach(function (key) {
      errorBoxes[key].textContent = "";
      errorBoxes[key].hidden = true;
    });
    result.textContent = "";
    result.className = "result";
  }

  /* 입력값 검사: 문제가 있으면 첫 번째 잘못된 칸을 돌려줌 */
  function validate() {
    var firstInvalid = null;

    if (!emailInput.value || !emailInput.checkValidity()) {
      showError(emailInput, errorBoxes.email, "올바른 이메일 주소를 입력해 주세요.");
      firstInvalid = firstInvalid || emailInput;
    }
    var nicknameLength = nicknameInput.value.trim().length;
    if (nicknameLength < 2 || nicknameLength > 20) {
      showError(nicknameInput, errorBoxes.nickname, "닉네임은 2자 이상 20자 이하로 입력해 주세요.");
      firstInvalid = firstInvalid || nicknameInput;
    }
    if (passwordInput.value.length < 6) {
      showError(passwordInput, errorBoxes.password, "비밀번호는 6자 이상 입력해 주세요.");
      firstInvalid = firstInvalid || passwordInput;
    }
    if (confirmInput.value !== passwordInput.value) {
      showError(confirmInput, errorBoxes.confirm, "비밀번호가 서로 다릅니다.");
      firstInvalid = firstInvalid || confirmInput;
    }
    return firstInvalid;
  }

  function showResult(message, isSuccess) {
    result.textContent = message;
    result.className = "result " + (isSuccess ? "success" : "failure");
  }

  /* 영어 오류 문구를 쉬운 한국어로 바꾸기 */
  function translateError(message) {
    var text = (message || "").toLowerCase();
    if (text.indexOf("already registered") !== -1) {
      return "이미 가입된 이메일입니다.";
    }
    if (text.indexOf("rate limit") !== -1) {
      return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
    }
    if (text.indexOf("password") !== -1) {
      return "비밀번호 조건에 맞지 않습니다. (6자 이상)";
    }
    if (text.indexOf("email") !== -1) {
      return "이메일 형식이 올바르지 않거나 사용할 수 없는 주소입니다.";
    }
    return "가입에 실패했습니다. (" + message + ")";
  }

  /* Supabase 회원가입 요청 (외부 라이브러리 없이 fetch 사용) */
  function signUp(email, password, nickname) {
    return fetch(SUPABASE_CONFIG.url + "/auth/v1/signup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_CONFIG.anonKey
      },
      body: JSON.stringify({
        email: email,
        password: password,
        data: { nickname: nickname }
      })
    }).then(function (response) {
      return response.json().then(function (data) {
        return { ok: response.ok, data: data };
      });
    });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearErrors();

    var firstInvalid = validate();
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "가입 처리 중...";

    signUp(emailInput.value.trim(), passwordInput.value, nicknameInput.value.trim())
      .then(function (response) {
        if (response.ok) {
          if (response.data.access_token) {
            showResult("가입이 완료되었습니다. 아래 '로그인' 링크로 이동해 로그인해 주세요.", true);
          } else {
            showResult("가입 요청이 완료되었습니다. 이메일 확인이 필요한 설정입니다. 확인 메일의 링크를 눌러 주세요.", true);
          }
          form.reset();
        } else {
          var message = response.data.msg || response.data.error_description ||
                        response.data.message || "알 수 없는 오류";
          showResult(translateError(message), false);
        }
      })
      .catch(function () {
        showResult("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.", false);
      })
      .then(function () {
        submitButton.disabled = false;
        submitButton.textContent = "가입하기";
        result.focus();
      });
  });
})();
