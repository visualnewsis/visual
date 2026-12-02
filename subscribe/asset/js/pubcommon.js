/**
 * pubcommon.js
 * 퍼블리싱 공통 스크립트
 */

document.addEventListener('DOMContentLoaded', function () {

	/* 동의 항목 - 화살표를 누르면 안내 영역이 열리고 닫힌다 (상태는 .active) */
	var agreeList = document.querySelectorAll('.form-agree');
	agreeList.forEach(function (agreeEl) {
		var agreeBtn = agreeEl.querySelector('.agree-toggle');
		if (!agreeBtn) return;
		var agreeName = agreeBtn.getAttribute('data-name') || '';
		agreeBtn.addEventListener('click', function () {
			var isOpen = agreeEl.classList.toggle('active');
			agreeBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
			agreeBtn.setAttribute('aria-label', agreeName + (isOpen ? ' 내용 접기' : ' 내용 펼치기'));
		});
	});

	/* 새 소식 신청 - 이메일 유효성 검사와 토스트 메시지 */
	var subForm = document.querySelector('.sub-form');
	if (subForm) {
		var subInput = subForm.querySelector('.form-input');
		var subBtn = subForm.querySelector('.btn');
		var subToast = subForm.querySelector('.sub-toast');
		var subAgree = subForm.querySelector('input[name="agree"]');
		var subMarketing = subForm.querySelector('input[name="agree-ad"]');
		var submitLabel = subBtn.textContent;
		var genericError = '일시적인 오류로 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.';
		var isSending = false;
		var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

		/* 토스트 표시 - type: error | info | success. 다음 동작(입력, 체크, 다시 신청)이 있을 때까지 그대로 보인다 */
		function showToast(type, message) {
			subToast.className = 'sub-toast sub-toast-' + type;
			subToast.textContent = message;
			void subToast.offsetWidth;
			subToast.classList.add('active');
		}

		function hideToast() {
			subToast.classList.remove('active');
		}

		function setInvalid(isInvalid) {
			subInput.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
		}

		async function requestSubscribe(email) {
			var payload = { email: email, privacy_agree: subAgree.checked };
			if (subMarketing) {
				payload.marketing_agree = subMarketing.checked;
			}
			var controller = new AbortController();
			var timeout = setTimeout(function () { controller.abort(); }, 16000);
			try {
				var response = await fetch(subForm.action, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(payload),
					credentials: 'omit',
					signal: controller.signal
				});
				return { status: response.status, body: await response.json() };
			} finally {
				clearTimeout(timeout);
			}
		}

		subInput.addEventListener('input', function () {
			setInvalid(false);
			hideToast();
		});

		if (subAgree) {
			subAgree.addEventListener('change', hideToast);
		}

		subForm.addEventListener('submit', async function (e) {
			e.preventDefault();
			if (isSending) return;
			var email = subInput.value.trim().toLowerCase();

			if (email === '') {
				setInvalid(true);
				showToast('error', '이메일 주소를 입력해 주세요.');
				subInput.focus();
				return;
			}
			if (email.length > 200 || !emailPattern.test(email)) {
				setInvalid(true);
				showToast('error', '올바른 이메일 형식이 아닙니다. 다시 확인해 주세요.');
				subInput.focus();
				return;
			}
			if (!subAgree || !subAgree.checked) {
				showToast('error', '필수 항목(개인정보 수집 및 이용)에 동의해 주세요.');
				if (subAgree) subAgree.focus();
				return;
			}

			setInvalid(false);
			isSending = true;
			subBtn.disabled = true;
			subBtn.textContent = '신청 중…';
			subForm.setAttribute('aria-busy', 'true');
			hideToast();
			try {
				var response = await requestSubscribe(email);
				var result = response.body;
				if (response.status === 200 && result && result.ok === true && result.kind === 'subscribed') {
					showToast('success', '새 소식 신청이 완료됐어요.');
				} else if (response.status === 200 && result && result.ok === true && result.kind === 'already') {
					showToast('info', '이미 새 소식을 신청한 이메일 주소예요.');
				} else if (response.status === 400 && result && result.ok === false && result.field === 'email') {
					setInvalid(true);
					showToast('error', '이메일 주소를 정확히 입력해 주세요.');
					subInput.focus();
				} else if (response.status === 400 && result && result.ok === false && result.field === 'privacy') {
					showToast('error', '개인정보 수집·이용에 동의해 주세요.');
					subAgree.focus();
				} else {
					showToast('error', genericError);
				}
			} catch (error) {
				showToast('error', genericError);
			} finally {
				isSending = false;
				subBtn.disabled = false;
				subBtn.textContent = submitLabel;
				subForm.removeAttribute('aria-busy');
			}
		});
	}

});
