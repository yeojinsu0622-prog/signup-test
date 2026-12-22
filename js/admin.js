(function () {
  "use strict";

  /* 관리자 아이디를 이메일로 바꿀 때 붙이는 주소 (예: admin -> admin@kongkong.app) */
  var ID_DOMAIN = "kongkong.app";

  var loginSection = document.getElementById("login-section");
  var panelSection = document.getElementById("panel-section");
  var loginForm = document.getElementById("admin-login-form");
  var idInput = document.getElementById("admin-id");
  var passwordInput = document.getElementById("admin-password");
  var idError = document.getElementById("admin-id-error");
  var passwordError = document.getElementById("admin-password-error");
  var loginButton = document.getElementById("admin-login-button");
  var loginResult = document.getElementById("login-result");

  var panelResult = document.getElementById("panel-result");
  var addButton = document.getElementById("add-button");
  var logoutButton = document.getElementById("admin-logout");
  var formSection = document.getElementById("form-section");
  var formTitle = document.getElementById("form-title");
  var memberForm = document.getElementById("member-form");
  var emailInput = document.getElementById("member-email");
  var nicknameInput = document.getElementById("member-nickname");
  var memberPasswordInput = document.getElementById("member-password");
  var passwordLabel = document.getElementById("member-password-label");
  var emailError = document.getElementById("member-email-error");
  var nicknameError = document.getElementById("member-nickname-error");
  var memberPasswordError = document.getElementById("member-password-error");
  var cancelButton = document.getElementById("cancel-button");
  var saveButton = document.getElementById("save-button");
  var summary = document.getElementById("member-summary");
  var rows = document.getElementById("member-rows");

  var editingId = null;   /* null 이면 "추가", 값이 있으면 "수정" */

  /* ---------- 공통 도구 ---------- */

  function showMessage(box, message, isSuccess) {
    box.textContent = message;
    box.className = "result " + (isSuccess ? "success" : "failure");
  }

  function clearMessage(box) {
    box.textContent = "";
    box.className = "result";
  }

  function showFieldError(input, box, message) {
    box.textContent = message;
    box.hidden = false;
    input.setAttribute("aria-invalid", "true");
  }

  function clearFieldErrors(pairs) {
    pairs.forEach(function (pair) {
      pair[0].removeAttribute("aria-invalid");
      pair[1].textContent = "";
      pair[1].hidden = true;
    });
  }

  function formatDate(isoText) {
    if (!isoText) {
      return "-";
    }
    var date = new Date(isoText);
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + month + "-" + day;
  }

  function toEmail(idText) {
    var value = idText.trim().toLowerCase();
    return value.indexOf("@") === -1 ? value + "@" + ID_DOMAIN : value;
  }

  /* 관리자 전용 기능(함수) 호출. 로그인 정보가 없어도 화면이 튕기지 않게 처리 */
  function callFunction(name, body) {
    return Auth.api("/rest/v1/rpc/" + name, {
      method: "POST",
      body: body || {},
      allowAnonymous: true
    });
  }

  /* 서버가 돌려준 오류를 사람이 읽을 문장으로 */
  function errorText(response) {
    var data = response.data || {};
    if (response.status === 401 || data.code === "42501") {
      return "관리자 권한이 없거나 로그인이 만료되었습니다. 다시 로그인해 주세요.";
    }
    if (data.code === "P0001" && data.message) {
      return data.message;
    }
    if (data.code === "PGRST202") {
      return "관리자 기능이 아직 설치되지 않았습니다. (SQL 3번을 실행했는지 확인해 주세요)";
    }
    return "요청에 실패했습니다.";
  }

  /* ---------- 화면 전환 ---------- */

  function showLogin(message) {
    panelSection.hidden = true;
    loginSection.hidden = false;
    if (message) {
      showMessage(loginResult, message, false);
    }
  }

  function showPanel() {
    loginSection.hidden = true;
    panelSection.hidden = false;
    closeForm();
    loadMembers();
  }

  /* 지금 로그인한 계정이 관리자인지 확인 */
  function checkAdmin() {
    return callFunction("is_admin").then(function (response) {
      return response.ok && response.data === true;
    });
  }

  /* ---------- 관리자 로그인 ---------- */

  loginForm.addEventListener("submit", function (event) {
    event.preventDefault();
    clearFieldErrors([[idInput, idError], [passwordInput, passwordError]]);
    clearMessage(loginResult);

    var firstInvalid = null;
    if (!idInput.value.trim()) {
      showFieldError(idInput, idError, "아이디를 입력해 주세요.");
      firstInvalid = idInput;
    }
    if (!passwordInput.value) {
      showFieldError(passwordInput, passwordError, "비밀번호를 입력해 주세요.");
      firstInvalid = firstInvalid || passwordInput;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    loginButton.disabled = true;
    loginButton.textContent = "로그인 중...";

    Auth.login(toEmail(idInput.value), passwordInput.value)
      .then(function () {
        return checkAdmin();
      })
      .then(function (isAdmin) {
        if (isAdmin) {
          passwordInput.value = "";
          showPanel();
        } else {
          Auth.clearSession();
          showMessage(loginResult, "관리자 계정이 아닙니다.", false);
          loginResult.focus();
        }
      })
      .catch(function (error) {
        var message = (error && error.message) ? error.message.replace("이메일", "아이디") :
                      "서버에 연결하지 못했습니다.";
        showMessage(loginResult, message, false);
        loginResult.focus();
      })
      .then(function () {
        loginButton.disabled = false;
        loginButton.textContent = "로그인";
      });
  });

  logoutButton.addEventListener("click", function () {
    Auth.logout();
  });

  /* ---------- 회원 목록 ---------- */

  function createCell(text, className) {
    var cell = document.createElement("td");
    if (className) {
      cell.className = className;
    }
    cell.textContent = text;
    return cell;
  }

  function createActionButton(label, ariaLabel, className, handler, disabled) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "mini-button " + className;
    button.textContent = label;
    button.setAttribute("aria-label", ariaLabel);
    button.disabled = !!disabled;
    button.addEventListener("click", handler);
    return button;
  }

  function renderMembers(members) {
    rows.textContent = "";
    summary.textContent = "전체 회원 " + members.length + "명";

    members.forEach(function (member) {
      var row = document.createElement("tr");

      row.appendChild(createCell(member.user_email, "col-email"));

      var nickCell = document.createElement("td");
      nickCell.appendChild(document.createTextNode(member.user_nickname));
      if (member.user_is_admin) {
        var badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = "관리자";
        nickCell.appendChild(badge);
      }
      row.appendChild(nickCell);

      row.appendChild(createCell(formatDate(member.user_created_at), "col-date"));
      row.appendChild(createCell(formatDate(member.user_last_sign_in_at), "col-date"));

      var manageCell = document.createElement("td");
      manageCell.className = "col-manage";
      manageCell.appendChild(createActionButton("수정", member.user_email + " 수정", "edit",
        function () { openForm(member); }, false));
      manageCell.appendChild(createActionButton("삭제", member.user_email + " 삭제", "delete",
        function () { deleteMember(member); }, member.user_is_admin));
      row.appendChild(manageCell);

      rows.appendChild(row);
    });
  }

  function loadMembers() {
    callFunction("admin_list_users").then(function (response) {
      if (response.ok) {
        renderMembers(response.data);
      } else if (response.status === 401 || (response.data && response.data.code === "42501")) {
        showLogin("관리자 권한이 없거나 로그인이 만료되었습니다. 다시 로그인해 주세요.");
      } else {
        showMessage(panelResult, errorText(response), false);
      }
    }).catch(function () {
      showMessage(panelResult, "서버에 연결하지 못했습니다.", false);
    });
  }

  /* ---------- 회원 추가 / 수정 입력 칸 ---------- */

  var fieldPairs = [
    [emailInput, emailError],
    [nicknameInput, nicknameError],
    [memberPasswordInput, memberPasswordError]
  ];

  function closeForm() {
    formSection.hidden = true;
    editingId = null;
    memberForm.reset();
    clearFieldErrors(fieldPairs);
  }

  function openForm(member) {
    clearMessage(panelResult);
    clearFieldErrors(fieldPairs);
    memberForm.reset();
    formSection.hidden = false;

    if (member) {
      editingId = member.user_id;
      formTitle.textContent = "회원 수정";
      emailInput.value = member.user_email;
      nicknameInput.value = member.user_nickname;
      /* 관리자 계정의 아이디(이메일)는 바꾸지 못하게 막음 */
      emailInput.readOnly = !!member.user_is_admin;
      passwordLabel.textContent = "새 비밀번호 (바꿀 때만 입력, 6자 이상)";
      nicknameInput.focus();
    } else {
      editingId = null;
      formTitle.textContent = "회원 추가";
      emailInput.readOnly = false;
      passwordLabel.textContent = "비밀번호 (6자 이상)";
      emailInput.focus();
    }
    formSection.scrollIntoView({ block: "nearest" });
  }

  addButton.addEventListener("click", function () {
    openForm(null);
  });

  cancelButton.addEventListener("click", function () {
    closeForm();
    addButton.focus();
  });

  /* 새 회원은 공개 가입 기능으로 만듦 (관리자 로그인 정보는 그대로 유지됨) */
  function createMember(email, nickname, password) {
    return fetch(SUPABASE_CONFIG.url + "/auth/v1/signup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_CONFIG.anonKey
      },
      body: JSON.stringify({ email: email, password: password, data: { nickname: nickname } })
    }).then(function (response) {
      return response.json().then(function (data) {
        return { ok: response.ok, data: data };
      });
    }).then(function (result) {
      if (!result.ok) {
        var text = ((result.data && (result.data.msg || result.data.message)) || "").toLowerCase();
        if (text.indexOf("already registered") !== -1) {
          throw new Error("이미 가입된 이메일입니다.");
        }
        if (text.indexOf("rate limit") !== -1) {
          throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
        }
        throw new Error("회원을 추가하지 못했습니다.");
      }
    });
  }

  memberForm.addEventListener("submit", function (event) {
    event.preventDefault();
    clearFieldErrors(fieldPairs);
    clearMessage(panelResult);

    var email = emailInput.value.trim().toLowerCase();
    var nickname = nicknameInput.value.trim();
    var password = memberPasswordInput.value;
    var isEdit = editingId !== null;
    var firstInvalid = null;

    if (!email || !emailInput.checkValidity()) {
      showFieldError(emailInput, emailError, "올바른 이메일 주소를 입력해 주세요.");
      firstInvalid = emailInput;
    }
    if (nickname.length < 2 || nickname.length > 20) {
      showFieldError(nicknameInput, nicknameError, "닉네임은 2자 이상 20자 이하로 입력해 주세요.");
      firstInvalid = firstInvalid || nicknameInput;
    }
    if ((!isEdit && password.length < 6) || (isEdit && password && password.length < 6)) {
      showFieldError(memberPasswordInput, memberPasswordError, "비밀번호는 6자 이상 입력해 주세요.");
      firstInvalid = firstInvalid || memberPasswordInput;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "저장 중...";

    var job;
    if (isEdit) {
      job = callFunction("admin_update_user", {
        p_id: editingId,
        p_email: email,
        p_nickname: nickname,
        p_password: password || null
      }).then(function (response) {
        if (!response.ok) {
          throw new Error(errorText(response));
        }
      });
    } else {
      job = createMember(email, nickname, password);
    }

    job.then(function () {
      showMessage(panelResult, isEdit ? "회원 정보를 수정했습니다." : "회원을 추가했습니다.", true);
      closeForm();
      loadMembers();
      panelResult.focus();
    }).catch(function (error) {
      showMessage(panelResult, error.message || "서버에 연결하지 못했습니다.", false);
      panelResult.focus();
    }).then(function () {
      saveButton.disabled = false;
      saveButton.textContent = "저장하기";
    });
  });

  /* ---------- 회원 삭제 ---------- */

  function deleteMember(member) {
    var question = member.user_email + " 회원을 삭제할까요?\n" +
                   "삭제하면 되돌릴 수 없습니다. (쓴 글은 남습니다)";
    if (!window.confirm(question)) {
      return;
    }
    clearMessage(panelResult);

    callFunction("admin_delete_user", { p_id: member.user_id }).then(function (response) {
      if (response.ok) {
        showMessage(panelResult, "회원을 삭제했습니다.", true);
        loadMembers();
      } else {
        showMessage(panelResult, errorText(response), false);
      }
      panelResult.focus();
    }).catch(function () {
      showMessage(panelResult, "서버에 연결하지 못했습니다.", false);
      panelResult.focus();
    });
  }

  /* ---------- 처음 열었을 때 ---------- */

  if (Auth.getSession()) {
    checkAdmin().then(function (isAdmin) {
      if (isAdmin) {
        showPanel();
      } else {
        showLogin("지금 로그인한 계정은 관리자가 아닙니다. 관리자 계정으로 로그인해 주세요.");
      }
    }).catch(function () {
      showLogin("서버에 연결하지 못했습니다.");
    });
  } else {
    showLogin();
  }
})();
