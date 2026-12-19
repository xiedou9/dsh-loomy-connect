window.__ModuleLoader__.load({
	id: "dsh-loomy-connect",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		let react_jsx_runtime = require("react/jsx-runtime");
		//#region src/entry-id.ts
		/**
		* Identity shared by the host and browser halves.
		*
		* `LOOMY_ENTRY_ID` is the cordis patch entry id in `cordis.patch.yml`, which
		* also becomes the settings namespace in DSH 0.2.1. The browser half keys the
		* provider card and the row configuration page by it, so changing the patch id
		* without changing this constant silently unhooks both.
		*/
		/** Package name, used as the bundle key on the Plugins page. */
		const LOOMY_PACKAGE = "dsh-loomy-connect";
		/** Profile entry id declared by `cordis.patch.yml`. */
		const LOOMY_ENTRY_ID = "llm-loomy";
		//#endregion
		//#region src/client/card-css.ts
		/**
		* Card chrome for the Plugin configuration contribution.
		*
		* DSH ships the official card shell (`PluginCard`) inside
		* `@deepseek-ai/dsh-client-ui-settings-plugins`, but that package exports only
		* `apply`/`inject` at runtime — the component itself is package-private. The
		* class names below are a deliberate, literal copy of that shell's CSS module
		* (`PluginCard.module.css`, MIT) so a third-party card is indistinguishable
		* from a first-party one: same 16px radius, same hairline border, same
		* hover/open background swap, same `.16s` chevron rotation.
		*
		* The owner of the stylesheet is this plugin, and its tag id is namespaced to
		* this plugin, so a DSH release that restyles the official shell cannot leave
		* this card half-styled: the two simply drift.
		*/
		/** Stable tag id; mirrors how the official bundles tag their own stylesheets. */
		const STYLE_TAG_ID = "dsh-loomy-connect/LoomyCard.module.css";
		/** Prefix keeping every rule out of the official (hashed) class namespace. */
		const CSS = {
			card: "dlc_card",
			cardOpen: "dlc_cardOpen",
			header: "dlc_header",
			headText: "dlc_headText",
			name: "dlc_name",
			description: "dlc_description",
			chevron: "dlc_chevron",
			chevronOpen: "dlc_chevronOpen",
			body: "dlc_body",
			section: "dlc_section",
			heading: "dlc_heading",
			row: "dlc_row",
			status: "dlc_status",
			tiles: "dlc_tiles",
			tile: "dlc_tile",
			tileLabel: "dlc_tileLabel",
			tileValue: "dlc_tileValue",
			tileHint: "dlc_tileHint",
			text: "dlc_text",
			hint: "dlc_hint",
			error: "dlc_error",
			list: "dlc_list",
			listItem: "dlc_listItem",
			listMain: "dlc_listMain",
			listName: "dlc_listName",
			listNote: "dlc_listNote",
			listMeta: "dlc_listMeta",
			pill: "dlc_pill",
			refreshInner: "dlc_refreshInner",
			refreshSpin: "dlc_refreshSpin",
			tabs: "dlc_tabs",
			tab: "dlc_tab",
			tabActive: "dlc_tabActive",
			ctx: "dlc_ctx",
			table: "dlc_table",
			tableHeader: "dlc_tableHeader",
			tableRow: "dlc_tableRow",
			tableCell: "dlc_tableCell",
			dash: "dlc_dash",
			page: "dlc_page",
			panel: "dlc_panel",
			statusBar: "dlc_statusBar",
			statusBarText: "dlc_statusBarText",
			statusBarMeta: "dlc_statusBarMeta",
			field: "dlc_field",
			fieldLabel: "dlc_fieldLabel",
			input: "dlc_input",
			actions: "dlc_actions",
			switchList: "dlc_switchList",
			switchRow: "dlc_switchRow",
			switchBox: "dlc_switchBox",
			switchLabel: "dlc_switchLabel",
			switchId: "dlc_switchId",
			listNameOff: "dlc_listNameOff",
			pillOff: "dlc_pillOff",
			callout: "dlc_callout",
			calloutHead: "dlc_calloutHead",
			calloutTitle: "dlc_calloutTitle",
			calloutCount: "dlc_calloutCount",
			calloutText: "dlc_calloutText",
			badgeRoot: "dlc_badgeRoot",
			badgeButton: "dlc_badgeButton",
			badgeButtonOpen: "dlc_badgeButtonOpen",
			badgePanel: "dlc_badgePanel",
			badgePanelHead: "dlc_badgePanelHead",
			badgePanelTitle: "dlc_badgePanelTitle",
			badgeRefresh: "dlc_badgeRefresh",
			badgeRows: "dlc_badgeRows",
			badgeRow: "dlc_badgeRow",
			badgeRowTotal: "dlc_badgeRowTotal",
			badgeRowLabel: "dlc_badgeRowLabel",
			badgeRowValue: "dlc_badgeRowValue",
			badgeFoot: "dlc_badgeFoot"
		};
		const STYLESHEET = `
.dlc_card{border:.5px solid var(--dsw-alias-border-l4);background:var(--dsw-alias-bg-layer-3);border-radius:16px;list-style:none;transition:border-color .16s,background .16s}
.dlc_card:hover{border-color:var(--dsw-alias-label-dimmed)}
.dlc_cardOpen{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-label-dimmed)}
.dlc_header{appearance:none;width:100%;font:inherit;color:inherit;text-align:left;cursor:pointer;background:0 0;border:0;border-radius:12px;align-items:center;gap:12px;padding:14px 16px;display:flex}
.dlc_header:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.dlc_headText{flex-direction:column;flex:1;gap:4px;min-width:0;display:flex}
.dlc_name{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:600;line-height:1.4}
.dlc_description{color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:1.5}
.dlc_chevron{color:var(--dsw-alias-label-tertiary);flex:none;transition:transform .16s}
.dlc_chevronOpen{transform:rotate(180deg)}
.dlc_body{border-top:.5px solid var(--dsw-alias-border-l2);margin:0 16px;padding-bottom:8px}
.dlc_section{flex-direction:column;gap:6px;padding:12px 0;display:flex}
.dlc_section+.dlc_section{border-top:.5px solid var(--dsw-alias-border-l2)}
.dlc_heading{color:var(--dsw-alias-label-primary);margin:0;font-size:13px;font-weight:500;line-height:1.5}
.dlc_row{align-items:center;gap:12px;flex-wrap:wrap;justify-content:space-between;display:flex}
.dlc_status{align-items:center;gap:8px;color:var(--dsw-alias-label-primary);font-size:13px;font-weight:500;line-height:1.5;display:flex}
.dlc_tiles{flex-wrap:wrap;gap:12px;display:flex}
.dlc_tile{box-sizing:border-box;flex:1 1 180px;min-width:0;padding:12px 14px;border:.5px solid var(--dsw-alias-border-l4);border-radius:8px;background:var(--dsw-alias-bg-layer-3)}
.dlc_tileLabel{align-items:center;gap:6px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.5;display:flex}
.dlc_tileValue{margin-top:6px;color:var(--dsw-alias-label-primary);font-size:24px;font-weight:600;line-height:1.25}
.dlc_tileHint{margin-top:2px;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.5}
.dlc_text{color:var(--dsw-alias-label-secondary);margin:0;font-size:13px;line-height:1.5}
.dlc_hint{color:var(--dsw-alias-label-tertiary);margin:0;font-size:12px;line-height:1.5}
/* The official shell's equivalent rule names --dsw-alias-label-error, which no
   shipped theme defines (the text silently inherits). Use a token that exists. */
.dlc_error{color:var(--dsw-alias-state-error-primary);margin:0;font-size:12px;line-height:1.5}
.dlc_list{margin:8px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
.dlc_listItem{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.dlc_listMain{display:flex;align-items:baseline;gap:6px;min-width:0}
.dlc_listName{color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dlc_listNote{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.5;flex:none}
.dlc_listMeta{display:inline-flex;align-items:center;gap:6px;flex:none}
/* Rate and promotion read as the same kind of thing — what a call costs — so
   they share one chip. Tabular figures stop the digits from drifting. */
.dlc_pill{padding:1px 8px;border-radius:999px;font-size:11px;line-height:18px;white-space:nowrap;font-variant-numeric:tabular-nums;background:var(--dsw-alias-state-success-subtle,rgba(34,160,107,.12));color:var(--dsw-alias-state-success-primary,#22a06b)}
.dlc_refreshInner{display:inline-flex;align-items:center;gap:6px}
.dlc_refreshSpin{animation:dlc_spin .7s linear infinite}
@keyframes dlc_spin{to{transform:rotate(360deg)}}
/* Two-tab switch (账户 / 模型). Plain buttons styled to the shell tokens — the
   official settings shell ships no public tab primitive, and the card already
   copies the shell chrome rather than importing it, so this stays consistent. */
.dlc_tabs{display:flex;gap:4px;padding:10px 0 2px;border-top:.5px solid var(--dsw-alias-border-l2);margin-top:2px}
.dlc_tab{appearance:none;font:inherit;cursor:pointer;background:0 0;border:0;color:var(--dsw-alias-label-tertiary);font-size:13px;font-weight:500;line-height:1.5;padding:6px 12px;border-radius:8px}
.dlc_tab:hover{background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-secondary)}
.dlc_tabActive{background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary)}
.dlc_ctx{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.5;white-space:nowrap;font-variant-numeric:tabular-nums}
/* Models tab as a grid table: name / context / billing land in their own
   columns; image generators simply sort last instead of carrying a type
   chip, so the name column keeps the full width. The table is a vertical
   stack of per-row grids — the row grids share the same three-column track,
   which is what keeps header and rows aligned. */
.dlc_table{--dlc-cols:minmax(0,1fr) 84px 96px;margin:8px 0 0;display:flex;flex-direction:column}
.dlc_tableHeader{align-items:center;display:grid;color:var(--dsw-alias-label-tertiary);font-size:12px;font-weight:500;line-height:1.5;padding:8px;text-align:left;column-gap:12px;grid-template-columns:var(--dlc-cols)}
.dlc_tableRow{align-items:center;display:grid;border-bottom:.5px solid var(--dsw-alias-border-l2);padding:5px 8px;column-gap:12px;grid-template-columns:var(--dlc-cols)}
.dlc_tableRow:last-child{border-bottom:0}
.dlc_tableCell{align-items:center;display:flex;gap:6px;min-width:0;text-align:left;justify-content:flex-start}
.dlc_tableCell>.dlc_listName{flex:1 1 auto;min-width:0;overflow-wrap:anywhere;white-space:normal}
/* Context and billing are numbers, so their cells — and the header cells above
   them — hug the right edge. The header spans need the flex context too, or
   justify-content would have no effect on them. */
.dlc_tableHeader>span{align-items:center;display:flex;min-width:0}
.dlc_tableHeader>span+span{align-items:center;display:flex;min-width:0;justify-content:flex-end}
.dlc_tableRow>.dlc_tableCell+span,.dlc_tableRow>.dlc_tableCell+.dlc_tableCell{justify-content:flex-end}
.dlc_dash{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.5}
/* DSH 0.2.x has no single card shell to copy: the bundle page, the row page
   and the provider-card seat are three different hosts, so the contributions
   share a plain vertical rhythm instead of the old list-item chrome. */
.dlc_page{display:flex;flex-direction:column;gap:16px;min-width:0}
.dlc_panel{display:flex;flex-direction:column;gap:12px;min-width:0}
.dlc_statusBar{align-items:center;gap:8px;flex-wrap:wrap;display:flex;padding:0;min-width:0}
.dlc_statusBar>button{margin-left:auto;flex:none}
.dlc_statusBarText{color:var(--dsw-alias-label-primary);font-size:13px;font-weight:500;line-height:1.5}
.dlc_statusBarMeta{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dlc_field{display:flex;flex-direction:column;gap:6px;min-width:0}
.dlc_fieldLabel{color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.5}
.dlc_input{box-sizing:border-box;width:100%;height:36px;padding:0 12px;border-radius:8px;border:.5px solid var(--dsw-alias-border-l4);background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}
.dlc_input:focus{border-color:var(--dsw-alias-state-business-primary);box-shadow:inset 0 0 0 .5px var(--dsw-alias-state-business-primary)}
.dlc_input:disabled{opacity:.6;cursor:not-allowed}
.dlc_actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
/* Disabled-model switch: one row per chat model, name and id on one line so a
   long id cannot push the checkbox out of alignment. */
.dlc_switchList{display:flex;flex-direction:column;gap:2px;margin-top:4px}
.dlc_switchRow{align-items:center;gap:10px;display:flex;padding:6px 8px;border-radius:8px;cursor:pointer;min-width:0}
.dlc_switchRow:hover{background:var(--dsw-alias-bg-layer-3)}
.dlc_switchBox{flex:none;width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.dlc_switchBox:disabled{cursor:not-allowed}
.dlc_switchLabel{color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5;flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dlc_switchId{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.5;margin-left:auto;flex:none;font-variant-numeric:tabular-nums}
/* A disabled model stays listed on the card, dimmed, so it can be restored. */
.dlc_listNameOff{color:var(--dsw-alias-label-tertiary);text-decoration:line-through}
.dlc_pillOff{padding:1px 8px;border-radius:999px;font-size:11px;line-height:18px;white-space:nowrap;background:var(--dsw-alias-bg-layer-4,rgba(127,127,127,.16));color:var(--dsw-alias-label-tertiary)}
/* Banner pointing at the row configuration page. It carries the only visible
   label for a control DSH itself renders as a quiet row-id button. */
.dlc_callout{border:.5px solid var(--dsw-alias-border-l4);border-left:2px solid var(--dsw-alias-brand-primary);border-radius:8px;background:var(--dsw-alias-bg-layer-3);padding:10px 14px;display:flex;flex-direction:column;gap:4px}
.dlc_calloutHead{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dlc_calloutTitle{color:var(--dsw-alias-label-primary);font-size:13px;font-weight:600;line-height:1.5}
.dlc_calloutCount{padding:1px 8px;border-radius:999px;font-size:11px;line-height:18px;font-variant-numeric:tabular-nums;background:var(--dsw-alias-bg-layer-4,rgba(127,127,127,.16));color:var(--dsw-alias-label-secondary)}
.dlc_calloutText{color:var(--dsw-alias-label-secondary);margin:0;font-size:12px;line-height:1.6}
/* Composer credit badge. The composer clips its own overflow, so the panel is
   absolutely positioned above the button rather than portalled to <body>; that
   keeps it inside the composer's stacking context without a DOM move. */
.dlc_badgeRoot{position:relative;display:inline-flex;flex:none}
.dlc_badgeButton{appearance:none;font:inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:0 0;color:var(--dsw-alias-label-tertiary)}
.dlc_badgeButton:hover{background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-secondary)}
.dlc_badgeButton:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.dlc_badgeButton:disabled{opacity:.5;cursor:not-allowed}
.dlc_badgeButtonOpen{background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary)}
.dlc_badgePanel{position:absolute;bottom:calc(100% + 6px);left:0;z-index:20;box-sizing:border-box;width:216px;padding:10px 12px;border:.5px solid var(--dsw-alias-border-l4);border-radius:10px;background:var(--dsw-alias-bg-layer-2);box-shadow:0 8px 24px rgba(0,0,0,.28);display:flex;flex-direction:column;gap:6px}
.dlc_badgePanelHead{display:flex;align-items:center;justify-content:space-between;gap:8px}
.dlc_badgePanelTitle{color:var(--dsw-alias-label-primary);font-size:12px;font-weight:600;line-height:1.5}
.dlc_badgeRefresh{appearance:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:0;border-radius:5px;background:0 0;color:var(--dsw-alias-label-tertiary)}
.dlc_badgeRefresh:hover{background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-secondary)}
.dlc_badgeRefresh:disabled{cursor:not-allowed;opacity:.6}
.dlc_badgeRows{display:flex;flex-direction:column;gap:2px}
.dlc_badgeRow{display:flex;align-items:baseline;justify-content:space-between;gap:12px;font-size:12px;line-height:1.6}
.dlc_badgeRowLabel{color:var(--dsw-alias-label-secondary)}
.dlc_badgeRowValue{color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;font-weight:500}
.dlc_badgeRowTotal{border-top:.5px solid var(--dsw-alias-border-l2);margin-top:2px;padding-top:4px}
.dlc_badgeRowTotal>.dlc_badgeRowLabel,.dlc_badgeRowTotal>.dlc_badgeRowValue{color:var(--dsw-alias-label-primary);font-weight:600}
.dlc_badgeFoot{margin:0;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:1.5}
`;
		/**
		* Install the card stylesheet once per document.
		*
		* Called at module scope, so it runs while the module loader materializes this
		* bundle — the same moment the official bundles inject theirs, which is what
		* lets the loader inventory and dispose the tag with the module.
		*/
		function ensureLoomyCardStyles() {
			if (typeof document === "undefined") return;
			if (document.querySelector(`style[data-plugin-css=${JSON.stringify(STYLE_TAG_ID)}]`) !== null) return;
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-loomy-connect";
			tag.dataset.pluginCss = STYLE_TAG_ID;
			tag.textContent = STYLESHEET;
			document.head.appendChild(tag);
		}
		ensureLoomyCardStyles();
		//#endregion
		//#region src/status-paths.ts
		/** Node-free constants and types shared by the Host and browser halves. */
		/** Plugin-owned status endpoint consumed by its browser half. */
		const LOOMY_STATUS_PATH = "/plugins/dsh-loomy-connect/status";
		/** Web sign-in: request a code, submit it, or drop the session. */
		const LOOMY_LOGIN_PATH = "/plugins/dsh-loomy-connect/login";
		/** Device-evidence status / interactive authorization. */
		const LOOMY_DEVICE_EVIDENCE_PATH = "/plugins/dsh-loomy-connect/device-evidence";
		//#endregion
		//#region src/client/LoomySignInPanel.tsx
		/**
		* Two-step SMS sign-in for a Loomy account.
		*
		* The page posts to the plugin's own host route; the session stays on the host
		* side, so this component only ever sees "worked" or "did not".
		*/
		/** Send one JSON action to the host sign-in route. */
		async function postLogin(body) {
			const response = await fetch(LOOMY_LOGIN_PATH, {
				method: "POST",
				headers: {
					accept: "application/json",
					"content-type": "application/json"
				},
				credentials: "same-origin",
				body: JSON.stringify(body)
			});
			const value = await response.json().catch(() => void 0);
			if (value === void 0) throw new Error(`HTTP ${response.status}`);
			if (!response.ok) {
				const message = typeof value.error === "string" ? value.error : `HTTP ${response.status}`;
				const error = new Error(message);
				if (typeof value.code === "string") error.code = value.code;
				throw error;
			}
			return value;
		}
		/** Map iFlytek's error codes onto the card's own wording. */
		function describeFailure(error, t) {
			const code = error.code;
			if (code === "PHONE_INVALID" || code === "INVALID_PHONE") return t("signInInvalidPhone");
			if (code === "INVALID_CODE" || code === "CODE_INVALID" || code === "CODE_EXPIRED") return t("signInCodeRejected");
			return t("signInFailed", { message: error instanceof Error ? error.message : String(error) });
		}
		/** Phone → code → session, with the code challenge kept in component state. */
		function LoomySignInPanel({ t, onSignedIn }) {
			const [phone, setPhone] = (0, react.useState)("");
			const [code, setCode] = (0, react.useState)("");
			const [messageId, setMessageId] = (0, react.useState)(void 0);
			const [busy, setBusy] = (0, react.useState)(void 0);
			const [error, setError] = (0, react.useState)(void 0);
			const [notice, setNotice] = (0, react.useState)(void 0);
			const digital = phone.replace(/\D/gu, "");
			const sendCode = async () => {
				setBusy("code");
				setError(void 0);
				setNotice(void 0);
				try {
					const reply = await postLogin({
						action: "code",
						phone: digital
					});
					if (typeof reply.messageId !== "string" || reply.messageId === "") throw new Error("no message id");
					setMessageId(reply.messageId);
					const minutes = Math.max(1, Math.round((reply.expiresIn ?? 300) / 60));
					setNotice(t("signInCodeSent", { minutes }));
				} catch (failure) {
					setError(describeFailure(failure, t));
				} finally {
					setBusy(void 0);
				}
			};
			const verify = async () => {
				if (messageId === void 0) return;
				setBusy("verify");
				setError(void 0);
				try {
					const reply = await postLogin({
						action: "verify",
						phone: digital,
						code: code.trim(),
						messageId
					});
					if (reply.persistent === false) setError(t("signInNotPersisted"));
					onSignedIn(typeof reply.account === "string" ? reply.account : void 0);
				} catch (failure) {
					setError(describeFailure(failure, t));
				} finally {
					setBusy(void 0);
				}
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: CSS.section,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
						className: CSS.heading,
						children: t("signInHeading")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: CSS.hint,
						children: t("signInHint")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.field,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
							className: CSS.fieldLabel,
							htmlFor: "dlc-phone",
							children: t("signInPhone")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							id: "dlc-phone",
							className: CSS.input,
							inputMode: "tel",
							autoComplete: "tel",
							value: phone,
							placeholder: "13800000000",
							disabled: busy !== void 0,
							onChange: (event) => {
								setPhone(event.target.value);
								setMessageId(void 0);
								setCode("");
								setNotice(void 0);
								setError(void 0);
							}
						})]
					}),
					messageId === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.field,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
							className: CSS.fieldLabel,
							htmlFor: "dlc-code",
							children: t("signInCode")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							id: "dlc-code",
							className: CSS.input,
							inputMode: "numeric",
							autoComplete: "one-time-code",
							value: code,
							disabled: busy !== void 0,
							onChange: (event) => {
								setCode(event.target.value);
								setError(void 0);
							}
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: CSS.actions,
						children: messageId === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "primary",
							size: "sm",
							disabled: busy !== void 0 || digital.length < 6,
							onClick: () => void sendCode(),
							children: busy === "code" ? t("signInSending") : t("signInSendCode")
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "primary",
							size: "sm",
							disabled: busy !== void 0 || code.trim() === "",
							onClick: () => void verify(),
							children: busy === "verify" ? t("signInSubmitting") : t("signInSubmit")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "outline",
							size: "sm",
							disabled: busy !== void 0,
							onClick: () => void sendCode(),
							children: busy === "code" ? t("signInSending") : t("signInSendCode")
						})] })
					}),
					notice === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: CSS.hint,
						children: notice
					}),
					error === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: CSS.error,
						children: error
					})
				]
			});
		}
		//#endregion
		//#region src/client/LoomyAccountPanel.tsx
		/**
		* Account, points and model table for the full-page surfaces.
		*
		* The component is presentational: the page owns the status transport, so a
		* single poll feeds everything below.
		*/
		/** Map our transport outcome onto the primitive's state vocabulary. */
		function dotState$1(status) {
			switch (status) {
				case "signed-in": return "done";
				case "error": return "error";
				default: return "idle";
			}
		}
		function formatNumber$2(value) {
			return new Intl.NumberFormat(void 0).format(value);
		}
		function formatTime$1(ms) {
			return new Intl.DateTimeFormat(void 0, {
				dateStyle: "medium",
				timeStyle: "short"
			}).format(new Date(ms));
		}
		/**
		* The rate or promo Loomy appends to a model name — `…（x3.0）`, `…（限时免费）`.
		*
		* Mirrors the tags `catalog.ts` parses, anchored to the end so a name that
		* legitimately contains parentheses keeps them.
		*/
		const NAME_TAG$1 = /[（(]\s*(?:x\s*[0-9]+(?:\.[0-9]+)?|[^（）()]*免费[^（）()]*)\s*[）)]\s*$/u;
		/** The model name without the rate tag, which the table shows in its own column. */
		function modelName$1(name) {
			return name.replace(NAME_TAG$1, "").trim();
		}
		/** Loomy's own spelling, one decimal: 3 → `x3.0`, 3.3 → `x3.3`. */
		function formatRate(rate) {
			return `x${Number.isInteger(rate) ? rate.toFixed(1) : rate}`;
		}
		/** Compact token count: 262144 → `262K`, 1_048_576 → `1M`. */
		function formatContext(value) {
			if (value >= 1e6) {
				const millions = value / 1e6;
				return `${Math.round(millions * 10) / 10}M`;
			}
			if (value >= 1e3) return `${Math.round(value / 1e3)}K`;
			return String(value);
		}
		/** Localize the promotional label, falling back to Loomy's own wording. */
		function promoLabel(promo, t) {
			return /免费/u.test(promo) ? t("badgeLimitedFree") : promo;
		}
		function renderModelRow(model, t) {
			const off = model.disabled === true;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: CSS.tableRow,
				role: "row",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: CSS.tableCell,
						role: "gridcell",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: off ? `${CSS.listName} ${CSS.listNameOff}` : CSS.listName,
							children: modelName$1(model.name)
						}), off ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: CSS.pillOff,
							children: t("badgeDisabled")
						}) : null]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: CSS.tableCell,
						role: "gridcell",
						children: model.contextWindow === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: CSS.ctx,
							children: t("modelsContextNone")
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: CSS.ctx,
							children: formatContext(model.contextWindow)
						})
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: CSS.tableCell,
						role: "gridcell",
						children: model.rate === void 0 && model.promo === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: CSS.dash,
							children: "—"
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: CSS.listMeta,
							children: [model.rate === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: CSS.pill,
								children: formatRate(model.rate)
							}), model.promo === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: CSS.pill,
								children: promoLabel(model.promo, t)
							})]
						})
					})
				]
			}, model.id);
		}
		/** One labelled number: the permanent or the daily-gift balance. */
		function PointsTile({ label, value, hint }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: CSS.tile,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: CSS.tileLabel,
						children: label
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: CSS.tileValue,
						children: formatNumber$2(value)
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: CSS.tileHint,
						children: hint
					})
				]
			});
		}
		/** Loomy 2.0 device-evidence 设备令牌：显示状态 + 点击授权按钮（打开浏览器走官方网页授权）。 */
		function LoomyDeviceEvidenceSection({ t, onAuthorized }) {
			const [state, setState] = (0, react.useState)(void 0);
			const [busy, setBusy] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(void 0);
			const [openUrl, setOpenUrl] = (0, react.useState)(void 0);
			const [polling, setPolling] = (0, react.useState)(false);
			const load = async () => {
				try {
					const response = await fetch(LOOMY_DEVICE_EVIDENCE_PATH, { headers: { accept: "application/json" }, credentials: "same-origin" });
					const value = await response.json().catch(() => void 0);
					if (response.ok && value !== void 0) setState(value);
					return value;
				} catch { return void 0; }
			};
			(0, react.useEffect)(() => { void load().then((value) => { if (value?.flow?.state === "waiting") setPolling(true); }); }, []);
			(0, react.useEffect)(() => {
				if (!polling) return;
				let stopped = false;
				const timer = setInterval(async () => {
					if (stopped) return;
					const value = await load();
					if (stopped || value === void 0) return;
					if (value.authorized === true) { setPolling(false); setBusy(false); setError(void 0); onAuthorized?.(); return; }
					if (value.flow !== void 0 && value.flow.state !== "waiting") {
						setPolling(false); setBusy(false);
						if (value.flow.state !== "authorized") setError(value.flow.error ?? t("deviceEvidenceExpired"));
					}
				}, 2000);
				return () => { stopped = true; clearInterval(timer); };
			}, [polling]);
			const start = async () => {
				setBusy(true); setError(void 0); setOpenUrl(void 0);
				let popup;
				try { popup = window.open("about:blank", "_blank"); } catch {}
				try {
					const response = await fetch(LOOMY_DEVICE_EVIDENCE_PATH, { method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action: "start" }) });
					const value = await response.json().catch(() => void 0);
					if (!response.ok || value?.ok !== true) throw new Error(value?.error ?? `HTTP ${response.status}`);
					setOpenUrl(value.openUrl);
					if (popup) { try { popup.opener = null; popup.location.href = value.openUrl; } catch {} }
					setPolling(true);
					await load();
				} catch (e) {
					try { popup?.close(); } catch {}
					setBusy(false);
					setError(e instanceof Error ? e.message : String(e));
				}
			};
			const authorized = state?.authorized === true;
			const waiting = polling || state?.flow?.state === "waiting";
			const statusText = state === void 0 ? t("deviceEvidenceChecking") : authorized ? t("deviceEvidenceAuthorized", { time: formatTime$1(Date.parse(state.expiresAt)) }) : waiting ? t("deviceEvidenceWaiting") : t("deviceEvidenceMissing");
			const buttonText = busy && !waiting ? t("deviceEvidenceStarting") : waiting ? t("deviceEvidenceWaiting") : authorized ? t("deviceEvidenceReauthorize") : t("deviceEvidenceAuthorize");
			return react.createElement("div", { className: CSS.section },
				react.createElement("h3", { className: CSS.heading }, t("deviceEvidenceHeading")),
				react.createElement("p", { className: CSS.text, role: "status" }, statusText),
				react.createElement("p", { className: CSS.hint }, t("deviceEvidenceHint")),
				error === void 0 ? null : react.createElement("p", { className: CSS.error }, t("deviceEvidenceError", { message: error })),
				openUrl === void 0 ? null : react.createElement("p", { className: CSS.hint }, react.createElement("a", { href: openUrl, target: "_blank", rel: "noreferrer" }, t("deviceEvidenceOpenLink"))),
				react.createElement("div", { className: CSS.actions }, react.createElement(_deepseek_ai_dsh_client_ui_primitives.Button, { variant: "outline", size: "sm", disabled: busy || waiting, onClick: () => void start() }, buttonText))
			);
		}
		/** Sign-in state, points and the reachable model list. */
		function LoomyAccountPanel({ t, status, busy, onRefresh, onCredentialChanged }) {
			/** Which of the two tabs (积分 / 模型) is showing. */
			const [tab, setTab] = (0, react.useState)("account");
			const [signingOut, setSigningOut] = (0, react.useState)(false);
			const [accountsOpen, setAccountsOpen] = (0, react.useState)(false);
			const [busyAccount, setBusyAccount] = (0, react.useState)("");
			const accounts = status.status === "signed-in" && Array.isArray(status.accounts) ? status.accounts : [];
			const accountAction = async (action, accountId) => {
				setBusyAccount(accountId);
				try {
					await fetch(LOOMY_LOGIN_PATH, { method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action, accountId }) });
				} catch {} finally {
					setBusyAccount("");
					onCredentialChanged();
				}
			};
			const label = status.status === "signed-in" ? status.account === void 0 ? t("signedIn") : t("signedInAs", { account: status.account }) : status.status === "error" ? t("requestFailed") : t("signedOut");
			const rawUpdatedAt = status.status === "signed-in" ? status.points?.updatedAt : void 0;
			const updatedMs = rawUpdatedAt === void 0 ? void 0 : Date.parse(rawUpdatedAt);
			const models = status.status === "signed-in" ? status.models : void 0;
			const sourceLabel = status.status === "signed-in" ? status.source === "account" ? t("sourceAccount") : status.source === "workspace" ? t("sourceWorkspace") : t("sourceDesktop") : void 0;
			const signOut = async () => {
				setSigningOut(true);
				try {
					await fetch(LOOMY_LOGIN_PATH, {
						method: "POST",
						headers: {
							accept: "application/json",
							"content-type": "application/json"
						},
						credentials: "same-origin",
						body: JSON.stringify({ action: "logout" })
					});
				} catch {} finally {
					setSigningOut(false);
					onCredentialChanged();
				}
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: CSS.panel,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: CSS.section,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: CSS.row,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: CSS.status,
								role: "status",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: dotState$1(status.status) }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: label }),
									sourceLabel === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
										tone: "neutral",
										children: sourceLabel
									})
								]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: CSS.listMeta,
								children: [status.status === "signed-in" && status.source === "account" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "outline",
									size: "sm",
									disabled: signingOut,
									onClick: () => void signOut(),
									children: t("signOut")
								}) : null, /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "outline",
									size: "sm",
									disabled: busy,
									onClick: onRefresh,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: CSS.refreshInner,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconRefreshOutlineMedium, { className: busy ? CSS.refreshSpin : void 0 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: busy ? t("refreshing") : t("refresh") })]
									})
								})]
							})]
						})
					}),
					status.status === "signed-in" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.tabs,
						role: "tablist",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							role: "tab",
							"aria-selected": tab === "account",
							className: tab === "account" ? `${CSS.tab} ${CSS.tabActive}` : CSS.tab,
							onClick: () => setTab("account"),
							children: t("tabPoints")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							role: "tab",
							"aria-selected": tab === "models",
							className: tab === "models" ? `${CSS.tab} ${CSS.tabActive}` : CSS.tab,
							onClick: () => setTab("models"),
							children: t("tabModels")
						})]
					}), tab === "account" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.section,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
								className: CSS.heading,
								children: t("pointsHeading")
							}),
							status.points === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: CSS.text,
								children: t("pointsUnavailable")
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: CSS.tiles,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PointsTile, {
										label: t("permanentPoints"),
										value: status.points.permanent,
										hint: t("permanentPointsHint")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PointsTile, {
										label: t("dailyPoints"),
										value: status.points.daily,
										hint: t("dailyPointsHint")
									})]
								}),
								updatedMs === void 0 || Number.isNaN(updatedMs) ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: CSS.hint,
									children: t("updatedAt", { time: formatTime$1(updatedMs) })
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: CSS.hint,
									children: status.pointsLive === true ? t("pointsLive") : t("pointsCached")
								})
							] }),
							status.pointsError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: CSS.error,
								children: t("pointsError", { message: status.pointsError })
							})
						]
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.section,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: CSS.row,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
									className: CSS.heading,
									children: t("modelsHeading")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
									tone: "neutral",
									children: t("modelsTag", { count: status.modelCount })
								})]
							}),
							models === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: CSS.table,
								role: "grid",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: CSS.tableHeader,
										role: "row",
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												role: "columnheader",
												children: t("modelsColModel")
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												role: "columnheader",
												children: t("modelsColContext")
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												role: "columnheader",
												children: t("modelsColBill")
											})
										]
									}),
									models.filter((model) => model.image !== true).map((model) => renderModelRow(model, t)),
									models.filter((model) => model.image === true).map((model) => renderModelRow(model, t))
								]
							}),
							models === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: CSS.hint,
								children: t("disableModelsWhere")
							})
						]
					})] }) : null,
					accounts.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.section,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: CSS.row,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { className: CSS.heading, children: t("accountsHeading", { count: accounts.length }) }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, { variant: "outline", size: "sm", disabled: busyAccount !== "", onClick: () => setAccountsOpen(!accountsOpen), children: accountsOpen ? t("accountAddClose") : t("accountAdd") })
								]
							}),
							accounts.map((item) => {
								const active = item.active === true;
								const pts = active ? status.points : item.points;
								return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: CSS.row,
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { className: CSS.status, children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: `${item.maskedPhone ?? item.id}${item.creditBlocked === true ? ` · ${t("accountCreditBlocked")}` : ""}` }),
											active ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, { tone: "neutral", children: t("accountActive") }) : null
										] }),
										/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { className: CSS.listMeta, children: [
											pts === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: `${t("permanentPoints")} ${pts.permanent} · ${t("dailyPoints")} ${pts.daily}` }),
											!active && pts === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: item.pointsError === void 0 ? "—" : t("pointsError", { message: item.pointsError }) }) : null,
											!active ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, { variant: "outline", size: "sm", disabled: busyAccount !== "", onClick: () => void accountAction("switch", item.id), children: busyAccount === item.id ? t("accountSwitchBusy") : t("accountSwitch") }) : null,
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, { variant: "outline", size: "sm", disabled: busyAccount !== "", onClick: () => void accountAction("remove", item.id), children: busyAccount === item.id ? t("accountRemoveBusy") : t("accountRemove") })
										] })
									]
								});
							}),
							accountsOpen ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(LoomySignInPanel, { t, onSignedIn: onCredentialChanged }) : null
						]
					}) : null,
										status.status === "signed-in" && status.source === "desktop" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: CSS.section,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: CSS.hint,
							children: t("desktopFallbackHint")
						})
					}) : null,
					status.status === "signed-out" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: CSS.text,
						children: t("signedOutHint")
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(LoomySignInPanel, {
						t,
						onSignedIn: onCredentialChanged
					})] }) : null,
					status.status === "signed-in" && status.source === "desktop" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(LoomySignInPanel, {
						t,
						onSignedIn: onCredentialChanged
					}) : null,
					status.status === "error" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: CSS.error,
						children: status.message
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(LoomyDeviceEvidenceSection, {
						t,
						onAuthorized: onCredentialChanged
					})
				]
			});
		}
		//#endregion
		//#region src/client/use-loomy-status.ts
		/** Shared status transport for every browser surface this plugin contributes. */
		/** Shortest time the refresh control stays visibly busy. */
		const MIN_BUSY_MS = 600;
		/**
		* Poll the host status route.
		*
		* `pollMs` is optional: the compact provider card fetches once and refreshes
		* on demand, while the two full pages keep the account fresh in the background
		* only while the account is signed in.
		*/
		function useLoomyStatus(t, options = {}) {
			const { pollMs } = options;
			const [status, setStatus] = (0, react.useState)({ status: "signed-out" });
			const [busy, setBusy] = (0, react.useState)(false);
			const mounted = (0, react.useRef)(true);
			(0, react.useEffect)(() => {
				mounted.current = true;
				return () => {
					mounted.current = false;
				};
			}, []);
			const load = (0, react.useCallback)(async (signal, force = false) => {
				try {
					const response = await fetch(force ? `${LOOMY_STATUS_PATH}?refresh=1` : LOOMY_STATUS_PATH, {
						headers: { accept: "application/json" },
						credentials: "same-origin",
						...signal === void 0 ? {} : { signal }
					});
					const value = await response.json().catch(() => void 0);
					if (!response.ok) throw new Error(`HTTP ${response.status}`);
					if (mounted.current && signal?.aborted !== true && value !== void 0) setStatus(value);
				} catch (error) {
					if (mounted.current && signal?.aborted !== true) setStatus({
						status: "error",
						message: error instanceof Error ? error.message : t("requestFailed")
					});
				}
			}, [t]);
			const refresh = (0, react.useCallback)(async (force = false) => {
				setBusy(true);
				const started = Date.now();
				try {
					await load(void 0, force);
				} finally {
					const elapsed = Date.now() - started;
					if (elapsed < MIN_BUSY_MS) await new Promise((resolve) => window.setTimeout(resolve, MIN_BUSY_MS - elapsed));
					if (mounted.current) setBusy(false);
				}
			}, [load]);
			(0, react.useEffect)(() => {
				const controller = new AbortController();
				load(controller.signal);
				return () => {
					controller.abort();
				};
			}, [load]);
			(0, react.useEffect)(() => {
				if (pollMs === void 0 || status.status !== "signed-in") return;
				const controller = new AbortController();
				const timer = window.setInterval(() => {
					load(controller.signal);
				}, pollMs);
				return () => {
					window.clearInterval(timer);
					controller.abort();
				};
			}, [
				load,
				pollMs,
				status.status
			]);
			return {
				status,
				busy,
				refresh
			};
		}
		//#endregion
		//#region src/client/LoomyPluginPage.tsx
		/** Account, points and model table, with the page supplying the chrome. */
		function LoomyPluginPage({ t }) {
			const { status, busy, refresh } = useLoomyStatus(t, { pollMs: 6e4 });
			const disabled = status.status === "signed-in" ? status.blockedModels?.length ?? 0 : 0;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: CSS.page,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: CSS.text,
						children: t("intro")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.callout,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: CSS.calloutHead,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: CSS.calloutTitle,
								children: t("modelsSwitchTitle")
							}), disabled === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: CSS.calloutCount,
								children: t("disableModelsCount", { count: disabled })
							})]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: CSS.calloutText,
							children: t("modelsSwitchWhere")
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(LoomyAccountPanel, {
						t,
						status,
						busy,
						onRefresh: () => void refresh(true),
						onCredentialChanged: () => void refresh(true)
					})
				]
			});
		}
		//#endregion
		//#region src/client/LoomyStatusBar.tsx
		function dotState(status) {
			switch (status) {
				case "signed-in": return "done";
				case "error": return "error";
				default: return "idle";
			}
		}
		function formatNumber$1(value) {
			return new Intl.NumberFormat(void 0).format(value);
		}
		/** One line: sign-in state, permanent balance, refresh. */
		function LoomyStatusBar({ t }) {
			const { status, busy, refresh } = useLoomyStatus(t, { pollMs: 6e4 });
			const label = status.status === "signed-in" ? status.account === void 0 ? t("signedIn") : t("signedInAs", { account: status.account }) : status.status === "error" ? t("requestFailed") : t("signedOut");
			const permanent = status.status === "signed-in" ? status.points?.permanent : void 0;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: CSS.statusBar,
				role: "status",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: dotState(status.status) }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: CSS.statusBarText,
						children: label
					}),
					permanent === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: CSS.statusBarMeta,
						children: t("statusPoints", { value: formatNumber$1(permanent) })
					}),
					status.status === "signed-in" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: CSS.statusBarMeta,
						children: t("signedOutHint")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "outline",
						size: "sm",
						disabled: busy,
						onClick: () => void refresh(true),
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: CSS.refreshInner,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconRefreshOutlineMedium, { className: busy ? CSS.refreshSpin : void 0 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: busy ? t("refreshing") : t("refresh") })]
						})
					})
				]
			});
		}
		//#endregion
		//#region src/client/LoomyRowConfig.tsx
		/**
		* The `llm-loomy` row page on the Plugins screen: the two path overrides DSH
		* 0.2.x lets this plugin write, plus a compact status line.
		*
		* DSH 0.2.x only passes an editable form to `plugins.row.config`; the bundle
		* page is read-only. Writes go through `form.mutate`, which fences on the
		* revision the page read and persists into the profile patch.
		*/
		function textField(value) {
			return typeof value === "string" ? value : "";
		}
		/** The stored disabled-model list, ignoring anything not a non-empty string. */
		function idList(value) {
			if (!Array.isArray(value)) return [];
			return value.filter((id) => typeof id === "string" && id !== "");
		}
		/**
		* The name without the rate/promo tag Loomy appends, which is what the switch
		* list shows; the tag stays visible in the Models tab of the bundle page.
		*/
		const NAME_TAG = /[（(]\s*(?:x\s*[0-9]+(?:\.[0-9]+)?|[^（）()]*免费[^（）()]*)\s*[）)]\s*$/u;
		function modelName(name) {
			return name.replace(NAME_TAG, "").trim();
		}
		/** Path overrides for non-standard Loomy installations, plus the model switch. */
		function LoomyRowConfig({ t, form }) {
			const section = form?.state.value ?? {};
			const [authFile, setAuthFile] = (0, react.useState)("");
			const [configFile, setConfigFile] = (0, react.useState)("");
			const [dirty, setDirty] = (0, react.useState)(false);
			const [saving, setSaving] = (0, react.useState)(false);
			const [message, setMessage] = (0, react.useState)(void 0);
			const [pending, setPending] = (0, react.useState)(void 0);
			const [modelsMessage, setModelsMessage] = (0, react.useState)(void 0);
			const [modelsSaving, setModelsSaving] = (0, react.useState)(false);
			const { status } = useLoomyStatus(t);
			(0, react.useEffect)(() => {
				if (dirty) return;
				setAuthFile(textField(section.authFile));
				setConfigFile(textField(section.configFile));
			}, [
				section.authFile,
				section.configFile,
				dirty
			]);
			const stored = idList(section.disabledModels);
			const selected = pending ?? stored;
			const models = status.status === "signed-in" ? status.models ?? [] : [];
			const editable = form !== void 0 && form.state.status === "ready" && form.state.writable;
			const save = async () => {
				if (form === void 0) return;
				setSaving(true);
				setMessage(void 0);
				const ops = [];
				const auth = authFile.trim();
				const config = configFile.trim();
				ops.push(auth === "" ? {
					op: "unset",
					path: ["authFile"]
				} : {
					op: "set",
					path: ["authFile"],
					value: auth
				});
				ops.push(config === "" ? {
					op: "unset",
					path: ["configFile"]
				} : {
					op: "set",
					path: ["configFile"],
					value: config
				});
				try {
					const accepted = await form.mutate(ops, form.state.revision);
					setMessage(accepted ? t("saved") : t("saveFailed"));
					if (accepted) setDirty(false);
				} catch {
					setMessage(t("saveFailed"));
				} finally {
					setSaving(false);
				}
			};
			/**
			* Write the whole list in one mutation.
			*
			* Array paths would work too, but a wholesale set keeps the stored order
			* equal to the check order and produces one revision bump per click.
			*/
			const writeModels = async (ids) => {
				if (form === void 0) return;
				setModelsSaving(true);
				setModelsMessage(void 0);
				setPending(ids);
				try {
					const accepted = await form.mutate([ids.length === 0 ? {
						op: "unset",
						path: ["disabledModels"]
					} : {
						op: "set",
						path: ["disabledModels"],
						value: ids
					}], form.state.revision);
					setModelsMessage(accepted ? t("modelsSaved") : t("saveFailed"));
					if (accepted) setPending(void 0);
				} catch {
					setModelsMessage(t("saveFailed"));
					setPending(void 0);
				} finally {
					setModelsSaving(false);
				}
			};
			const toggleModel = (id, on) => {
				const next = on ? [...selected, id] : selected.filter((item) => item !== id);
				writeModels(next);
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: CSS.page,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(LoomyStatusBar, { t }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.section,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
								className: CSS.heading,
								children: t("configPaths")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: CSS.hint,
								children: t("configHint")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: CSS.field,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
									className: CSS.fieldLabel,
									htmlFor: "dlc-auth-file",
									children: t("authFile")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									id: "dlc-auth-file",
									className: CSS.input,
									value: authFile,
									placeholder: t("authFileHint"),
									disabled: !editable || saving,
									onChange: (event) => {
										setDirty(true);
										setMessage(void 0);
										setAuthFile(event.target.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: CSS.field,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
									className: CSS.fieldLabel,
									htmlFor: "dlc-config-file",
									children: t("configFile")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									id: "dlc-config-file",
									className: CSS.input,
									value: configFile,
									placeholder: t("configFileHint"),
									disabled: !editable || saving,
									onChange: (event) => {
										setDirty(true);
										setMessage(void 0);
										setConfigFile(event.target.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: CSS.actions,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
										variant: "primary",
										size: "sm",
										disabled: !editable || saving || !dirty,
										onClick: () => void save(),
										children: saving ? t("saving") : t("save")
									}),
									form === void 0 || form.state.status === "unavailable" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: CSS.hint,
										children: t("namespaceUnavailable")
									}) : null,
									message === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: CSS.hint,
										children: message
									})
								]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.section,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
								className: CSS.heading,
								children: t("disableModelsHeading")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: CSS.hint,
								children: t("disableModelsHint")
							}),
							status.status !== "signed-in" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: CSS.hint,
								children: t("signedOutHint")
							}) : models.filter((model) => model.image !== true).length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: CSS.hint,
								children: t("disableModelsEmpty")
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: CSS.switchList,
								role: "group",
								"aria-label": t("disableModelsHeading"),
								children: models.filter((model) => model.image !== true).map((model) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: CSS.switchRow,
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											type: "checkbox",
											className: CSS.switchBox,
											checked: !selected.includes(model.id),
											disabled: !editable || modelsSaving,
											onChange: (event) => toggleModel(model.id, !event.target.checked)
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: CSS.switchLabel,
											children: modelName(model.name)
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: CSS.switchId,
											children: model.id
										})
									]
								}, model.id))
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: CSS.actions,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: CSS.hint,
									children: t("disableModelsCount", { count: selected.length })
								}), modelsMessage === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: CSS.hint,
									children: modelsMessage
								})]
							})
						]
					})
				]
			});
		}
		//#endregion
		//#region src/client/LoomyComposerBadge.tsx
		/**
		* Composer credit badge: a compact icon in the input toolbar that opens the
		* account's live points.
		*
		* It rides `conversation.input.activity`, the one composer seat documented as
		* sitting *after the model selector* and able to expand across the toolbar —
		* the same place other provider bundles put their account chip.
		*
		* The badge does not poll. Nothing is fetched until the popover opens, so a
		* conversation that never asks for points costs no upstream calls; the popover
		* holds a manual refresh for when the user wants a fresh figure.
		*/
		/** Read the status route once, and only the points out of it. */
		async function fetchPoints(signal) {
			const response = await fetch(`${LOOMY_STATUS_PATH}?refresh=1`, {
				headers: { accept: "application/json" },
				credentials: "same-origin",
				...signal === void 0 ? {} : { signal }
			});
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const value = await response.json().catch(() => void 0);
			if (value === void 0) throw new Error("empty response");
			if (value.status !== "signed-in") return void 0;
			if (value.points === void 0) throw new Error(value.pointsError ?? "no points");
			return {
				permanent: value.points.permanent,
				daily: value.points.daily,
				...typeof value.points.available === "number" ? { available: value.points.available } : {},
				...value.points.updatedAt === void 0 ? {} : { updatedAt: value.points.updatedAt },
				live: value.pointsLive === true,
				accounts: Array.isArray(value.accounts) ? value.accounts : []
			};
		}
function formatNumber(value) {
			return new Intl.NumberFormat(void 0).format(value);
		}
		function pointsTotal(points) {
			if (typeof points?.available === "number" && Number.isFinite(points.available)) return points.available;
			return (Number(points?.permanent) || 0) + (Number(points?.daily) || 0);
		}
		function formatTime(ms) {
			return new Intl.DateTimeFormat(void 0, { timeStyle: "short" }).format(new Date(ms));
		}
		/** The provider route this plugin registers. */
		const LOOMY_PROVIDER_ROUTE = "loomy";
		/** The composer's points icon and its popover. */
		function LoomyComposerBadge({ t, locked, directoryFor, sessionId }) {
			const [open, setOpen] = (0, react.useState)(false);
			const [points, setPoints] = (0, react.useState)(void 0);
			const [busy, setBusy] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(void 0);
			const root = (0, react.useRef)(null);
			const panelId = (0, react.useId)();
			const directory = sessionId === void 0 ? void 0 : directoryFor?.(sessionId);
			const mine = (0, react.useSyncExternalStore)((0, react.useCallback)((listener) => directory?.subscribe(listener) ?? (() => void 0), [directory]), (0, react.useCallback)(() => directory?.getSnapshot()?.current?.provider, [directory])) === LOOMY_PROVIDER_ROUTE;
			(0, react.useEffect)(() => {
				if (!mine) setOpen(false);
			}, [mine]);
			const load = (0, react.useCallback)(async (signal) => {
				setBusy(true);
				setError(void 0);
				try {
					const value = await fetchPoints(signal);
					if (signal?.aborted === true) return;
					setPoints(value);
					if (value === void 0) setError(t("pointsUnavailable"));
				} catch (failure) {
					if (signal?.aborted === true) return;
					setError(failure instanceof Error ? failure.message : String(failure));
				} finally {
					if (signal?.aborted !== true) setBusy(false);
				}
			}, [t]);
			(0, react.useEffect)(() => {
				if (!open) return;
				const controller = new AbortController();
				load(controller.signal);
				return () => {
					controller.abort();
				};
			}, [open, load]);
			(0, react.useEffect)(() => {
				if (!open) return;
				const onPointerDown = (event) => {
					if (root.current !== null && !root.current.contains(event.target)) setOpen(false);
				};
				const onKeyDown = (event) => {
					if (event.key === "Escape") setOpen(false);
				};
				document.addEventListener("pointerdown", onPointerDown);
				document.addEventListener("keydown", onKeyDown);
				return () => {
					document.removeEventListener("pointerdown", onPointerDown);
					document.removeEventListener("keydown", onKeyDown);
				};
			}, [open]);
			const updatedMs = points?.updatedAt === void 0 ? void 0 : Date.parse(points.updatedAt);
			if (!mine) return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: CSS.badgeRoot,
				ref: root,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: open ? `${CSS.badgeButton} ${CSS.badgeButtonOpen}` : CSS.badgeButton,
					"aria-label": t("pointsHeading"),
					"aria-expanded": open,
					"aria-controls": open ? panelId : void 0,
					title: t("pointsHeading"),
					disabled: locked,
					onClick: () => setOpen((value) => !value),
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
						width: "16",
						height: "16",
						viewBox: "0 0 16 16",
						"aria-hidden": "true",
						focusable: "false",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
							cx: "8",
							cy: "8",
							r: "6.25",
							fill: "none",
							stroke: "currentColor",
							strokeWidth: "1.25"
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
							d: "M8 4.75v6.5M10.1 6.4H6.9a1.1 1.1 0 0 0 0 2.2h2.2a1.1 1.1 0 0 1 0 2.2H5.9",
							fill: "none",
							stroke: "currentColor",
							strokeWidth: "1.25",
							strokeLinecap: "round"
						})]
					})
				}), open ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: CSS.badgePanel,
					id: panelId,
					role: "dialog",
					"aria-label": t("pointsHeading"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.badgePanelHead,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: CSS.badgePanelTitle,
							children: t("pointsHeading")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: CSS.badgeRefresh,
							"aria-label": t("refresh"),
							title: t("refresh"),
							disabled: busy,
							onClick: () => void load(),
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconRefreshOutlineMedium, { className: busy ? CSS.refreshSpin : void 0 })
						})]
					}), error !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: CSS.error,
						children: error
					}) : points === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: CSS.hint,
						children: busy ? t("loading") : t("pointsUnavailable")
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.badgeRows,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: CSS.badgeRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: CSS.badgeRowLabel,
									children: t("permanentPoints")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: CSS.badgeRowValue,
									children: formatNumber(points.permanent)
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: CSS.badgeRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: CSS.badgeRowLabel,
									children: t("dailyPoints")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: CSS.badgeRowValue,
									children: formatNumber(points.daily)
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: `${CSS.badgeRow} ${CSS.badgeRowTotal}`,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: CSS.badgeRowLabel,
									children: t("pointsAvailable")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: CSS.badgeRowValue,
									children: formatNumber(pointsTotal(points))
								})]
							})
						]
					}),
					points.accounts.length > 1 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { className: CSS.badgeRows, children: points.accounts.map((item) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: CSS.badgeRow,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: CSS.badgeRowLabel, children: `${item.maskedPhone ?? item.id}${item.active ? ` · ${t("accountActive")}` : ""}${item.creditBlocked === true ? ` · ${t("accountCreditBlocked")}` : ""}` }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: CSS.badgeRowValue, children: item.active === true ? formatNumber(pointsTotal(points)) : item.points === void 0 ? (item.pointsError === void 0 ? "—" : "!") : formatNumber(pointsTotal(item.points)) })]
					})) }) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: CSS.badgeFoot,
						children: [updatedMs === void 0 || Number.isNaN(updatedMs) ? null : `${t("updatedAt", { time: formatTime(updatedMs) })} · `, points.live ? t("pointsLive") : t("pointsCached")]
					})] })]
				}) : null]
			});
		}
		//#endregion
		//#region src/client/locales.ts
		/** Plugin-card copy registered under the settings.loomy locale namespace. */
		const en = {
			title: "DSH Loomy Connect",
			intro: "Sign in with a Loomy account and use its models directly in DSH — zero configuration, no API key.",
			expand: "Expand",
			collapse: "Collapse",
			loading: "Loading account…",
			signedOut: "Not signed in",
			signedOutHint: "Sign in with your Loomy account below, or open the Loomy desktop app once and this plugin follows that sign-in automatically.",
			signedInAs: "Signed in as {account}",
			signedIn: "Signed in",
			sourceWeb: "Web account",
			sourceWorkspace: "Web session",
			sourceAccount: "Loomy account",
			sourceDesktop: "Desktop app",
			accountsHeading: "Account pool ({count})",
			accountActive: "active",
			accountSwitch: "Switch",
			accountSwitchBusy: "Switching…",
			accountRemove: "Remove",
			accountRemoveBusy: "Removing…",
			accountAdd: "Add account",
			accountAddClose: "Close",
			accountCreditBlocked: "out of credit · disabled",
			desktopFallbackHint: "Currently signed in through the Loomy desktop app. Signing in below gives the plugin its own Loomy account session, with live points.",
			signInHeading: "Sign in with your Loomy account",
			signInHint: "Enter the phone number of your Loomy account; a verification code arrives by SMS.",
			signInPhone: "Phone number",
			signInSendCode: "Send code",
			signInSending: "Sending…",
			signInCode: "Verification code",
			signInSubmit: "Sign in",
			signInSubmitting: "Signing in…",
			signInCodeSent: "Code sent. It is valid for {minutes} minutes.",
			signInInvalidPhone: "That phone number was rejected by Loomy.",
			signInCodeRejected: "The code was rejected. Request a new one and try again.",
			signInFailed: "Sign-in failed: {message}",
			signInExpired: "The code expired. Request a new one.",
			signInNotPersisted: "Signed in, but the session could not be saved to disk — it will be gone after a restart.",
			signOut: "Sign out",
			signOutDone: "Signed out",
			pointsLive: "Live from Loomy’s points ledger.",
			pointsCached: "From the Loomy desktop app’s cache; it moves when the app refreshes it.",
			pointsHeading: "Points",
			permanentPoints: "Permanent points",
			permanentPointsHint: "Long-lived balance",
			dailyPoints: "Daily gift points",
			dailyPointsHint: "Refilled to 5000 on each daily sign-in",
			pointsAvailable: "Available",
			updatedAt: "Updated {time}",
			pointsSourceHint: "Read from Loomy’s own cache; the numbers move when Loomy refreshes it.",
			pointsUnavailable: "No points yet — sign in below, or open the Loomy app once.",
			pointsError: "Points unavailable: {message}",
			tabPoints: "Points",
			tabModels: "Models",
			modelsHeading: "Models",
			modelsTag: "{count} chat models",
			modelsContext: "Context {size}",
			modelsContextUnknown: "Context not provided",
			modelsColModel: "Model",
			modelsColContext: "Context",
			modelsColBill: "Billing",
			modelsContextNone: "Not provided",
			badgeLimitedFree: "Limited-time free",
			refresh: "Refresh",
			refreshing: "Refreshing…",
			requestFailed: "Request failed",
			statusPoints: "Points {value}",
			configPaths: "Path overrides",
			configHint: "Leave blank to use the platform default. Changes apply immediately.",
			authFile: "Auth session file",
			authFileHint: "Auto-detected when blank",
			configFile: "Model catalog file",
			configFileHint: "Auto-detected when blank",
			save: "Save",
			saving: "Saving…",
			saved: "Saved",
			saveFailed: "Save failed",
			namespaceUnavailable: "Configuration is read-only right now.",
			badgeDisabled: "Disabled",
			disableModelsHeading: "Disabled models",
			disableModelsHint: "Unticked models disappear from DSH’s model picker. Changes apply immediately, without a restart.",
			disableModelsEmpty: "Loomy reported no chat models yet — refresh once the desktop app is signed in.",
			disableModelsCount: "{count} disabled",
			disableModelsWhere: "Untick a model on this plugin’s llm-loomy row page to hide it from the picker.",
			modelsSaved: "Applied",
			modelsSwitchTitle: "Enable or disable models",
			modelsSwitchWhere: "Open the llm-loomy row under “Included plugins” below — click the row name itself, not the bundle title — then use “Disabled models” at the bottom of that page.",
			deviceEvidenceHeading: "Device trust token",
			deviceEvidenceChecking: "Checking device token…",
			deviceEvidenceAuthorized: "Authorized · valid until {time}",
			deviceEvidenceWaiting: "Waiting for browser authorization… tick the consent box and click “Start update” in the opened page.",
			deviceEvidenceMissing: "Not authorized — chat requests go without the device token.",
			deviceEvidenceExpired: "Authorization did not complete (expired or cancelled).",
			deviceEvidenceHint: "Loomy 2.0 sends X-Loomy-Device-Token on chat requests. The token is renewed automatically while DSH runs; click below to (re)authorize it in the browser.",
			deviceEvidenceError: "Authorization failed: {message}",
			deviceEvidenceOpenLink: "Open the authorization page",
			deviceEvidenceAuthorize: "Authorize device token",
			deviceEvidenceReauthorize: "Re-authorize",
			deviceEvidenceStarting: "Starting…"
		};
		const zh = {
			title: "DSH Loomy Connect",
			intro: "用 Loomy 账号登录，在 DSH 中直接使用它的模型，开箱即用，无需 API Key。",
			expand: "展开",
			collapse: "收起",
			loading: "正在读取账号…",
			signedOut: "未登录",
			signedOutHint: "在下方用 Loomy 账号登录；或者在 Loomy 桌面 App 里登录一次，插件也会自动跟随。",
			signedInAs: "已登录：{account}",
			signedIn: "已登录",
			sourceWeb: "网页账号",
			sourceWorkspace: "网页会话",
			sourceAccount: "Loomy 账号",
			sourceDesktop: "桌面 App",
			accountsHeading: "账号池（{count}）",
			accountActive: "当前使用",
			accountSwitch: "切换",
			accountSwitchBusy: "切换中…",
			accountRemove: "移除",
			accountRemoveBusy: "移除中…",
			accountAdd: "添加账号",
			accountAddClose: "收起",
			accountCreditBlocked: "积分不足 · 已停用",
			desktopFallbackHint: "当前通过 Loomy 桌面 App 登录。在下方登录后，插件将持有自己的 Loomy 账号登录态，积分为实时数据。",
			signInHeading: "登录 Loomy 账号",
			signInHint: "输入 Loomy 账号的手机号，验证码会以短信发送。",
			signInPhone: "手机号",
			signInSendCode: "发送验证码",
			signInSending: "正在发送…",
			signInCode: "验证码",
			signInSubmit: "登录",
			signInSubmitting: "正在登录…",
			signInCodeSent: "验证码已发送，{minutes} 分钟内有效。",
			signInInvalidPhone: "Loomy 拒绝了这个手机号。",
			signInCodeRejected: "验证码不正确，请重新获取后再试。",
			signInFailed: "登录失败：{message}",
			signInExpired: "验证码已过期，请重新获取。",
			signInNotPersisted: "已登录，但登录态没能写入磁盘 —— 重启后会失效。",
			signOut: "退出登录",
			signOutDone: "已退出登录",
			pointsLive: "实时读取自 Loomy 积分账本。",
			pointsCached: "读自 Loomy 桌面 App 的缓存，App 刷新后这里才会变化。",
			pointsHeading: "积分余额",
			permanentPoints: "永久积分",
			permanentPointsHint: "长期有效的积分",
			dailyPoints: "每日赠送积分",
			dailyPointsHint: "每日登录后刷新为 5000",
			pointsAvailable: "可用合计",
			updatedAt: "更新于 {time}",
			pointsSourceHint: "积分读自 Loomy 本地缓存，Loomy 刷新后这里才会变化。",
			pointsUnavailable: "还没有积分数据 —— 在下方登录，或打开一次 Loomy。",
			pointsError: "积分查询失败：{message}",
			tabPoints: "积分",
			tabModels: "模型",
			modelsHeading: "模型",
			modelsTag: "{count} 个可对话",
			modelsContext: "上下文 {size}",
			modelsContextUnknown: "上下文未提供",
			modelsColModel: "模型",
			modelsColContext: "上下文",
			modelsColBill: "计费",
			modelsContextNone: "—",
			badgeLimitedFree: "限时免费",
			refresh: "刷新",
			refreshing: "正在刷新…",
			requestFailed: "请求失败",
			statusPoints: "积分 {value}",
			configPaths: "路径覆盖",
			configHint: "留空则使用平台默认路径；保存后立即生效。",
			authFile: "登录态文件",
			authFileHint: "留空自动探测",
			configFile: "模型清单文件",
			configFileHint: "留空自动探测",
			save: "保存",
			saving: "正在保存…",
			saved: "已保存",
			saveFailed: "保存失败",
			namespaceUnavailable: "当前配置为只读。",
			badgeDisabled: "已禁用",
			disableModelsHeading: "禁用的模型",
			disableModelsHint: "取消勾选的模型会从 DSH 的模型选择器中消失，保存后立即生效，无需重启。",
			disableModelsEmpty: "还没有读到 Loomy 的对话模型 —— 在桌面 App 登录后刷新一次。",
			disableModelsCount: "已禁用 {count} 个",
			disableModelsWhere: "在本插件的 llm-loomy 行配置页取消勾选某个模型，即可把它从选择器里隐藏。",
			modelsSaved: "已生效",
			modelsSwitchTitle: "启用 / 禁用模型",
			modelsSwitchWhere: "在下方「包含的组件」里点开 llm-loomy 这一行（点行名，不是上面的插件标题），页面最下方就是「禁用的模型」。",
			deviceEvidenceHeading: "设备信任令牌（device-evidence）",
			deviceEvidenceChecking: "正在读取设备令牌…",
			deviceEvidenceAuthorized: "已授权 · 有效至 {time}",
			deviceEvidenceWaiting: "等待浏览器授权… 请在弹出的页面勾选同意，点「开始更新」。",
			deviceEvidenceMissing: "未授权 —— 聊天请求不会带设备令牌。",
			deviceEvidenceExpired: "授权未完成（过期或已取消）。",
			deviceEvidenceHint: "Loomy 2.0 的聊天请求会带 X-Loomy-Device-Token。DSH 运行期间会自动续期；点下面的按钮可在浏览器里重新授权。",
			deviceEvidenceError: "授权失败：{message}",
			deviceEvidenceOpenLink: "打开授权页面",
			deviceEvidenceAuthorize: "授权设备令牌",
			deviceEvidenceReauthorize: "重新授权",
			deviceEvidenceStarting: "正在开始…"
		};
		//#endregion
		//#region src/client/index.tsx
		/** Stable browser-plugin name. */
		const name = "dsh-loomy-connect-client";
		/**
		* Client services required by the contributions. The three slot declarers are
		* named in the package's `dsh.client.inject` list, so cordis has materialized
		* them before this plugin's fiber starts.
		*/
		const inject = ["slots", "locale"];
		const LOCALE_NAMESPACE = "settings.loomy";
		/**
		* Register card copy and the three Loomy surfaces.
		*
		* Each registration is wrapped separately: a DSH slot-API change on one
		* surface degrades to a `console.error` instead of throwing into the loader
		* and taking the provider channel down with it.
		*/
		function apply(ctx) {
			ctx.effect(() => ctx.locale.register(LOCALE_NAMESPACE, {
				zh,
				en
			}), "dsh-loomy-connect: settings copy");
			const t = ctx.locale.bind(LOCALE_NAMESPACE);
			const injected = () => ({ t });
			try {
				ctx.slots.inject("plugins.bundle.config", () => ctx.slots.register({
					name: "plugins.bundle.config",
					key: LOOMY_PACKAGE,
					locale: LOCALE_NAMESPACE,
					inject: injected
				}, LoomyPluginPage));
			} catch (error) {
				console.error("[dsh-loomy-connect] bundle configuration page failed to load:", error);
			}
			try {
				ctx.slots.inject("plugins.row.config", () => ctx.slots.register({
					name: "plugins.row.config",
					key: `${LOOMY_PACKAGE}#${LOOMY_ENTRY_ID}`,
					locale: LOCALE_NAMESPACE,
					inject: injected
				}, LoomyRowConfig));
			} catch (error) {
				console.error("[dsh-loomy-connect] row configuration page failed to load:", error);
			}
			try {
				ctx.slots.inject("settings.models.provider-card", () => ctx.slots.register({
					name: "settings.models.provider-card",
					key: LOOMY_ENTRY_ID,
					locale: LOCALE_NAMESPACE,
					inject: injected
				}, LoomyStatusBar));
			} catch (error) {
				console.error("[dsh-loomy-connect] provider status bar failed to load:", error);
			}
			try {
				ctx.inject(["slots", "modelDirectories"], (scope) => {
					const directories = scope.modelDirectories;
					scope.slots.inject("conversation.input.right", () => scope.slots.register({
						name: "conversation.input.right",
						id: "dsh-loomy-connect:points",
						order: 100,
						locale: LOCALE_NAMESPACE,
						inject: () => ({
							...injected(),
							...directories === void 0 ? {} : { directoryFor: (sessionId) => directories.directoryFor(sessionId).store }
						})
					}, LoomyComposerBadge));
				});
			} catch (error) {
				console.error("[dsh-loomy-connect] composer points badge failed to load:", error);
			}
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		exports.name = name;
		return module.exports;
	}
});
