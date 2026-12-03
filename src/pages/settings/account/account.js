part(() => {
    /* 계정 설정 */
    if (account) $('acId').textContent = account.id;
    $('acPw').addEventListener('click', async () => {
      if (!account) return;
      const old = await ask({ title: '지금 비밀번호', value: '', ok: '다음', type: 'password', max: 128, label: '지금 비밀번호' }); if (!old) return;
      const u = await tryUser(account.id, 'hash', old);
      if (typeof u === 'number') { toast(`${u}초 뒤에 다시 해 주세요`); return; }
      if (!u) { toast('비밀번호가 달라요'); return; }
      const next = await ask({ title: '새 비밀번호', value: '', ok: '바꾸기', type: 'password', max: 128, label: '새 비밀번호' }); if (!next) return;
      if ([...next].length < 8) { toast('비밀번호는 8자 이상'); return; }
      try { await setPassword(account.uid, next, false); toast('바꿨어요'); } catch { toast('바꾸지 못했어요'); }
    });
    $('acOut').addEventListener('click', async () => {       // 저장을 기다리던 것을 마저 저장한 뒤 나감
      flushCode(); flushState(); clearTimeout(infoTimer);
      const p = getProject(currentId); if (p && (p.desc !== $('pjDesc').value || p.memo !== $('pjMemo').value)) { p.desc = $('pjDesc').value; p.memo = $('pjMemo').value; save(); }
      await dbDo('readwrite', st => st.count()).catch(() => {});
      try { localStorage.removeItem(SESSION_KEY); } catch {}
      location.hash = ''; location.reload();
    });
});
