import { Router } from 'express';
import { getDb } from '../db/index.js';
import { getAdapters } from '../adapters/index.js';
import { SafetyLayer, type MedicineRecord } from '../safety/index.js';
import { sseManager } from '../sse.js';

const router = Router();
const safety = new SafetyLayer();

async function notifyFamily(elderId: number, message: string, channel = 'mock_whatsapp') {
  const db = getDb();
  const adapters = getAdapters();
  const members = db
    .prepare('SELECT * FROM family_member WHERE elder_id = ?')
    .all(elderId) as Array<{ name: string; phone?: string }>;

  if (members.length === 0) {
    await adapters.notifier.send({ elderId, channel, recipient: 'Family', message });
    return;
  }

  for (const m of members) {
    await adapters.notifier.send({
      elderId,
      channel,
      recipient: m.name,
      message,
    });
  }
}

function createAlert(elderId: number, type: string, message: string) {
  const db = getDb();
  const res = db
    .prepare('INSERT INTO alert (elder_id, type, message, acknowledged) VALUES (?, ?, ?, 0)')
    .run(elderId, type, message);
  const alert = db.prepare('SELECT * FROM alert WHERE id = ?').get(res.lastInsertRowid);
  sseManager.emit(elderId, 'alert', alert);
  return alert;
}

router.post('/elders/:elderId/voice', async (req, res) => {
  try {
    const db = getDb();
    const elderId = Number(req.params.elderId);
    const { transcript = '', doseEventId, language } = req.body || {};

    const elder = db.prepare('SELECT * FROM elder WHERE id = ?').get(elderId) as any;
    if (!elder) return res.status(404).json({ error: 'Elder not found' });

    const lang = language || elder.language || 'hi';
    const isHi = lang !== 'en';
    const adapters = getAdapters();
    const elderName = elder.address_term || elder.name;

    let activeMedName = '';
    if (doseEventId) {
      const doseRow = db
        .prepare(
          `SELECT m.name, m.strength FROM dose_event d JOIN medicine m ON d.medicine_id = m.id WHERE d.id = ?`
        )
        .get(doseEventId) as { name: string; strength?: string } | undefined;
      if (doseRow) {
        activeMedName = `${doseRow.name}${doseRow.strength ? ' ' + doseRow.strength : ''}`;
      }
    }

    const rawResult = await adapters.intent.classify(transcript, lang);
    const safeResult = safety.enforce(rawResult, transcript);

    let response = '';
    let action: string | null = safeResult.intent;
    let requiresConfirmation = false;

    if (safeResult.intent === 'red_flag') {
      response = isHi
        ? '🚨 यह गंभीर हो सकता है! कृपया तुरंत 112 पर कॉल करें! हम आपके परिवार को अभी सूचित कर रहे हैं।'
        : '🚨 This could be serious! Please call 112 immediately! We are alerting your family right away.';

      const alertMsg = `${elder.name} ने गंभीर लक्षण बताए: "${transcript}" (Red Flag - Call 112)`;
      createAlert(elderId, 'red_flag', alertMsg);
      await notifyFamily(elderId, `🚨 URGENT: ${alertMsg}`, 'mock_sms');
    } else if (safeResult.intent === 'symptom') {
      response = isHi
        ? 'कृपया अपने डॉक्टर को फ़ोन करें। हम आपके परिवार को बता रहे हैं।'
        : 'Please call your doctor. We are notifying your family.';

      const alertMsg = `${elder.name} ने लक्षण बताया: "${transcript}"`;
      const symptomRule = db
        .prepare("SELECT * FROM alert_rule WHERE elder_id = ? AND type = 'any_symptom' AND enabled = 1")
        .get(elderId);
      if (symptomRule) {
        createAlert(elderId, 'symptom', alertMsg);
      }
      await notifyFamily(elderId, `⚠️ ${alertMsg}`, 'mock_whatsapp');
    } else if (safeResult.intent === 'question') {
      const meds = db
        .prepare("SELECT * FROM medicine WHERE elder_id = ? AND status = 'active'")
        .all(elderId) as MedicineRecord[];

      const answer = safety.answerQuestion(transcript, meds, lang);
      if (answer) {
        response = answer;
      } else {
        response = isHi
          ? 'यह डॉक्टर से पूछना बेहतर होगा। क्या आप चाहते हैं कि हम परिवार को बताएँ?'
          : 'This is best asked to your doctor. Would you like us to inform your family?';
        action = 'doctor_question';
      }
    } else if (safeResult.intent === 'taken') {
      requiresConfirmation = true;
      const medLabel = activeMedName || (isHi ? 'दवाई' : 'your medicine');
      response = isHi
        ? `${elderName}, आपने ${medLabel} ले ली है — क्या यह सही है?`
        : `${elderName}, you took ${medLabel} — is that right?`;
    } else if (safeResult.intent === 'snooze') {
      requiresConfirmation = true;
      const medLabel = activeMedName || (isHi ? 'दवाई' : 'your medicine');
      response = isHi
        ? `${elderName}, ${medLabel} के लिए 15 मिनट बाद याद दिलाएँ — ठीक है?`
        : `${elderName}, remind you about ${medLabel} in 15 minutes — okay?`;
    } else if (safeResult.intent === 'skip') {
      requiresConfirmation = true;
      const medLabel = activeMedName || (isHi ? 'दवाई' : 'this dose');
      response = isHi
        ? `${elderName}, आपने ${medLabel} नहीं ली — क्या यह सही है?`
        : `${elderName}, skipping ${medLabel} — is that right?`;
    } else {
      response = isHi
        ? `आपने कहा: "${transcript}" — मुझे समझ नहीं आया, क्या आप दोबारा बोल सकते हैं?`
        : `You said: "${transcript}" — I didn't understand, could you please repeat?`;
    }

    // Save interaction
    db.prepare(
      'INSERT INTO interaction (elder_id, dose_event_id, transcript, intent, confidence, response) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(elderId, doseEventId || null, transcript, safeResult.intent, safeResult.confidence, response);

    sseManager.emit(elderId, 'interaction', {
      elder_id: elderId,
      transcript,
      intent: safeResult.intent,
      confidence: safeResult.confidence,
      response,
      created_at: new Date().toISOString(),
    });

    res.json({
      intent: safeResult.intent,
      confidence: safeResult.confidence,
      response,
      action,
      requiresConfirmation,
      doseEventId: doseEventId || null,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/elders/:elderId/voice/confirm', async (req, res) => {
  try {
    const db = getDb();
    const elderId = Number(req.params.elderId);
    const { doseEventId, intent, confirmed, reason } = req.body || {};

    const elder = db.prepare('SELECT * FROM elder WHERE id = ?').get(elderId) as any;
    if (!elder) return res.status(404).json({ error: 'Elder not found' });
    const isHi = elder.language !== 'en';

    if (!confirmed) {
      return res.json({
        confirmed: false,
        message: isHi ? 'कोई बात नहीं, दोबारा बोलिए।' : 'No problem, please try again.',
      });
    }

    let dose: any = null;
    if (doseEventId) {
      dose = db
        .prepare(
          `SELECT d.*, m.name as medicine_name
           FROM dose_event d JOIN medicine m ON d.medicine_id = m.id
           WHERE d.id = ?`
        )
        .get(doseEventId);
    }

    if (intent === 'taken') {
      if (doseEventId) {
        db.prepare("UPDATE dose_event SET status = 'taken', acted_at = ? WHERE id = ?").run(
          new Date().toISOString(),
          doseEventId
        );
      }
      const medName = dose?.medicine_name || 'दवाई';
      await notifyFamily(elderId, `✅ ${elder.name} ने ${medName} (${dose?.slot || ''}) ले ली।`);
    } else if (intent === 'snooze') {
      if (doseEventId) {
        db.prepare("UPDATE dose_event SET status = 'snoozed', acted_at = ? WHERE id = ?").run(
          new Date().toISOString(),
          doseEventId
        );
      }
      await notifyFamily(elderId, `⏰ ${elder.name} ने दवाई 15 मिनट के लिए टाली है।`);
    } else if (intent === 'skip') {
      if (doseEventId) {
        db.prepare("UPDATE dose_event SET status = 'missed', reason = ?, acted_at = ? WHERE id = ?").run(
          reason || 'Elder skipped',
          new Date().toISOString(),
          doseEventId
        );
      }
      const reasonText = reason ? ` (कारण: ${reason})` : '';
      await notifyFamily(elderId, `❌ ${elder.name} ने दवाई नहीं ली${reasonText}।`);

      // Check consecutive missed rule
      const rule = db
        .prepare("SELECT * FROM alert_rule WHERE elder_id = ? AND type = 'consecutive_missed' AND enabled = 1")
        .get(elderId) as { threshold: number } | undefined;

      if (rule) {
        const recentDoses = db
          .prepare('SELECT status FROM dose_event WHERE elder_id = ? ORDER BY date DESC, slot DESC LIMIT ?')
          .all(elderId, rule.threshold) as Array<{ status: string }>;

        if (recentDoses.length >= rule.threshold && recentDoses.every((d) => d.status === 'missed')) {
          createAlert(
            elderId,
            'missed_dose',
            `${elder.name} ने लगातार ${rule.threshold} दवाइयाँ छोड़ी हैं।`
          );
        }
      }
    }

    let updatedDose = null;
    if (doseEventId) {
      updatedDose = db
        .prepare(
          `SELECT d.*, m.name as medicine_name, m.strength, m.dose, m.food_rule, m.pill_look_hi, m.pill_look_en
           FROM dose_event d JOIN medicine m ON d.medicine_id = m.id
           WHERE d.id = ?`
        )
        .get(doseEventId);
      sseManager.emit(elderId, 'dose_update', updatedDose);
    }

    res.json({
      confirmed: true,
      intent,
      dose: updatedDose,
      message:
        intent === 'taken'
          ? isHi
            ? 'बहुत अच्छा! दवाई ले ली गई है ✅'
            : 'Great! Dose marked as taken ✅'
          : intent === 'snooze'
          ? isHi
            ? 'ठीक है, 15 मिनट बाद याद दिलाएँगे ⏰'
            : 'Okay, will remind you in 15 minutes ⏰'
          : isHi
          ? 'ठीक है, परिवार को बता दिया गया है।'
          : 'Okay, your family has been informed.',
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Direct endpoint to alert family (e.g. when elder clicks "Alert family" on doctor question)
router.post('/elders/:elderId/alert-family', async (req, res) => {
  try {
    const db = getDb();
    const elderId = Number(req.params.elderId);
    const { message } = req.body || {};
    const elder = db.prepare('SELECT * FROM elder WHERE id = ?').get(elderId) as any;
    if (!elder) return res.status(404).json({ error: 'Elder not found' });

    const alertMsg = message || `${elder.name} ने डॉक्टर से जुड़ा सवाल पूछा है — कृपया उनसे बात करें।`;
    const alert = createAlert(elderId, 'general', alertMsg);
    await notifyFamily(elderId, `📞 ${alertMsg}`);
    res.json({ ok: true, alert });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
