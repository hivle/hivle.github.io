// Asks again when an answer isn't good (or none came), up to three times in
// all with a short wait between: GitHub, where the downloads really are, now
// and then fails for a moment. Gives the last answer, or null if there was none.
export async function retry(ask, good = (answer) => answer.ok, waits = [300, 1000]) {
  for (let i = 0; ; i++) {
    let answer = null;
    try { answer = await ask(); } catch (e) {}
    if ((answer && good(answer)) || i >= waits.length) return answer;
    if (answer && answer.body) answer.body.cancel().catch(() => {});   // (not read: let go of it)
    await new Promise((r) => setTimeout(r, waits[i]));
  }
}
