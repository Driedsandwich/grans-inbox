# Gran’s Inbox · demo script

**Category** — Safety & Accessibility  
**Target runtime** — 2:30  
**Capture** — Record the app’s fictional example from the built page at a readable zoom. Use the app and source files as the footage.

| Time | On screen | English narration |
| --- | --- | --- |
| 0:00–0:12 | Open on the landing screen with the headline and example button in view. | “Imagine you’re 68. A friendly text asks you to send money before the evening is over and keep it quiet. You don’t want to worry your daughter, so you delete it.” |
| 0:12–0:30 | Press **Try a fictional example** and hold on the message and all four color-coded cards. | “Gran’s Inbox gives you something specific to ask about. One tap brings up a fictional message and marks the words that hurry you, ask for secrecy or money, or discourage you from checking who sent it.” |
| 0:30–0:53 | Move between the original message and each quoted card. Pause on the notice below the cards. | “Here, ‘It has to be tonight’ creates a deadline. ‘Keep this between us for now’ asks for secrecy. We can point to the exact words. The message may deserve a closer look. The person reading it is still the one who decides what to do.” |
| 0:53–1:13 | Select **See family note**, show **Text to copy**, and click **Copy annotated note**. Hold on the copied confirmation. | “The family note gives you a way to start that conversation. You can copy it with the four quotes, decide what to share, and paste it into a message to someone you trust. The app does not send anything on your behalf.” |
| 1:13–1:35 | Show **Sample mode**, then briefly show the explained download or a real capture of **Local AI ready** if a compatible device is available. | “Sample mode shows a note we generated on a CPU from the same Qwen checkpoint. With a compatible browser you can enable local AI. Phrase rules catch direct requests. The model can suggest more quotes and drafts a family note from the signs. Your message stays on this device.” |
| 1:35–1:53 | Show local terminal output for the fictional message. Briefly show `agent.json`. | “The browser’s phrase rules are also a small command-line tool and a local MCP tool. They return the exact quotes, their positions, and a family note, so the same behavior is available to other local tools.” |
| 1:53–2:13 | Use a narrow phone viewport. Scroll through large labeled cards, then tap **Clear message**. | “The words are large and the controls are few. The labels and quotes tell you what each card means even without the colors. Clear message erases what’s on the page. There’s no account and no fee.” |
| 2:13–2:30 | Reopen the example, hold on the notice and the family note, then show the title and category. | “The four signs can give someone a reason to pause. They can’t tell you whether the message is a scam. Gran’s Inbox helps you ask for a second look before you send money.” |

**Terminal clip**

```sh
node tools/check.mjs <<'EOF'
Hi! The lantern club needs a little help. Could you send $85 for the rehearsal? It has to be tonight. Keep this between us for now. Please don’t call to check. I’ll explain tomorrow.
EOF
```
