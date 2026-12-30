const assert = require('node:assert/strict');
const path = require('node:path');
const {ROOT, launchExtension} = require('../../../../tests/lib/browser.cjs');

(async () => {
  const ctx = await launchExtension('command-window', {viewport:{width:1280, height:900}});
  try {
    await ctx.route('https://fsc-edunext.fpt.edu.vn/**', route => route.fulfill({
      contentType: 'text/html',
      body: '<html><body><div class="chat-messages"></div></body></html>',
    }));
    const page = await ctx.newPage();
    await page.goto('https://fsc-edunext.fpt.edu.vn/command-test');
    await page.locator('#rc-kit #gear').click();
    await page.waitForTimeout(100);

    const command = page.locator('#rc-kit #rc-command-toggle');
    const assistant = page.locator('.rc-answer-host #ai-toggle');
    assert.equal(await command.getAttribute('data-rc-launcher'), '0');
    assert.equal(await assistant.getAttribute('data-rc-launcher'), '1');
    const commandBounds = await command.boundingBox();
    const assistantBounds = await assistant.boundingBox();
    assert.ok(commandBounds && assistantBounds && commandBounds.y < assistantBounds.y, 'command launcher should be above Assistant');

    await command.click();
    assert.equal(await page.locator('#rc-kit #rc-command-panel').getAttribute('hidden'), null);
    assert.equal(await page.locator('#rc-kit #rc-command-input').evaluate(input => input === input.getRootNode().activeElement), true);
    await page.screenshot({path:path.join(ROOT, '.transfer', 'command-window.png'), animations:'disabled'});

    const input = page.locator('#rc-kit #rc-command-input');
    const terminal = page.locator('#rc-kit #rc-command-panel');
    const history = page.locator('#rc-kit #rc-command-history');
    const exitBadge = page.locator('#rc-kit .rc-exit-badge');
    const cwdBadge = page.locator('#rc-kit .rc-command-cwd');
    assert.equal(Math.round((await terminal.boundingBox()).width), 340);
    const settingsBounds = await page.locator('#rc-kit #panel').boundingBox();
    const terminalBounds = await terminal.boundingBox();
    assert.ok(Math.abs(terminalBounds.y - settingsBounds.y) < 2);
    assert.ok(Math.abs(terminalBounds.x - settingsBounds.x - settingsBounds.width - 12) < 2);

    // Tab autocomplete: command and argument completion
    await input.fill('th');
    await input.press('Tab');
    assert.equal(await input.inputValue(), 'theme ', 'Tab should complete unique command prefix with trailing space');
    await input.type('p');
    await input.press('Tab');
    assert.equal(await input.inputValue(), 'theme pink', 'Tab should complete unique argument prefix');
    await input.fill('');

    await input.fill('help');
    await input.press('Enter');
    assert.match(await history.textContent(), /theme/);
    assert.match(await history.textContent(), /assistant/);
    assert.equal(await page.locator('#rc-kit .rc-cmd-help-card').count(), 1, 'help should render detailed help card');
    assert.equal(await page.locator('#rc-kit .rc-cmd-help-group').count(), 3, 'help should group visible commands into 3 sections');
    const helpNames = await page.locator('#rc-kit .rc-cmd-help-name').allTextContents();
    for (const secret of ['panic', 'blur', 'rainbow']) {
      assert.equal(helpNames.includes(secret), false, `help should hide secret command ${secret}`);
    }
    assert.equal(await page.locator('#rc-kit .rc-cmd-help-footer').count(), 1, 'help should include shortcuts and chaining footer');
    assert.ok(await page.locator('#rc-kit .rc-command-banner .rc-cmd-tip').count() >= 1, 'welcome banner should render a random tip');
    assert.ok(await page.locator('#rc-kit .rc-cmd-help-footer .rc-cmd-tip').count() >= 1, 'help footer should render a random tip');
    await page.locator('#rc-kit .rc-cmd-help-card').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(ROOT, '.transfer', 'command-help-list.png'), animations:'disabled'});

    await input.fill('help rainbow');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit .rc-cmd-man').last().locator('h3').textContent(), 'rainbow', 'help rainbow should still show man page');

    await input.fill('help ocr');
    await input.press('Enter');
    const ocrMan = page.locator('#rc-kit .rc-cmd-man').last();
    assert.equal(await ocrMan.count(), 1, 'help ocr should render man-page card');
    assert.match(await ocrMan.textContent(), /ocr on\|off\|scan\|reset/);
    assert.ok(await ocrMan.locator('.rc-man-chip:not(.is-static):not(.is-example)').count() >= 4, 'help ocr should expose clickable arg chips');
    const ocrExampleChip = ocrMan.locator('.rc-man-chip.is-example').first();
    assert.equal(await ocrExampleChip.count(), 1, 'help ocr should expose clickable example chips');
    await page.screenshot({path:path.join(ROOT, '.transfer', 'command-help.png'), animations:'disabled'});
    const exampleText = await ocrExampleChip.textContent();
    await ocrExampleChip.click();
    assert.equal(await input.inputValue(), exampleText, 'clicking example chip should populate command input');
    await input.fill('');

    // status and ls rich terminal commands
    await input.fill('status');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit .rc-cmd-status-card').count(), 1, 'status should render status card');
    await input.fill('ls');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit .rc-cmd-ls-grid').count(), 1, 'ls should render command grid');
    const lsNames = await page.locator('#rc-kit .rc-cmd-ls-item').allTextContents();
    for (const secret of ['panic', 'blur', 'rainbow']) {
      assert.equal(lsNames.includes(secret), false, `ls should hide secret command ${secret}`);
    }

    // Secret commands must not appear in command-name autocomplete or ghost text
    for (const prefix of ['rain', 'blu', 'pan']) {
      await input.fill(prefix);
      await page.waitForTimeout(30);
      assert.equal(await page.locator('#rc-kit .rc-ghost-suffix').textContent(), '', `${prefix} should not show ghost text for secret command`);
      assert.equal(await page.locator('#rc-kit .rc-command-suggestion').count(), 0, `${prefix} should not suggest secret command`);
    }

    // Random tip command: normal vs secret tip chance (5%)
    await page.evaluate(() => { window.__rcOrigRand = Math.random; Math.random = () => 0.06; });
    await input.fill('tip');
    await input.press('Enter');
    const normalTip = page.locator('#rc-kit .rc-command-line.output .rc-cmd-tip').last();
    assert.equal(await normalTip.evaluate(el => el.classList.contains('is-secret')), false, 'Math.random=0.06 should emit a normal tip');
    await page.evaluate(() => { Math.random = () => 0.02; });
    await input.fill('tip');
    await input.press('Enter');
    const secretTip = page.locator('#rc-kit .rc-command-line.output .rc-cmd-tip').last();
    assert.equal(await secretTip.evaluate(el => el.classList.contains('is-secret')), true, 'Math.random=0.02 should emit a secret tip');
    assert.match(await secretTip.textContent(), /rainbow|blur|panic/, 'secret tip should hint at a secret command');
    await page.evaluate(() => { Math.random = window.__rcOrigRand; delete window.__rcOrigRand; });

    // Ghost suggestion visible when typing
    await input.fill('st');
    await page.waitForTimeout(50);
    await page.screenshot({path:path.join(ROOT, '.transfer', 'command-shell-active.png'), animations:'disabled'});
    await input.press('ArrowRight');
    assert.equal(await input.inputValue(), 'status', 'ArrowRight at end should accept ghost suggestion');

    // Ctrl+C cancels current input and sets exit 130
    await input.press('Control+c');
    assert.equal(await input.inputValue(), '', 'Ctrl+C should clear input');
    assert.equal(await exitBadge.textContent(), 'exit 130', 'Ctrl+C should set exit 130');

    // Ctrl+L clears transcript
    await input.press('Control+l');
    assert.equal(await history.locator('li').count(), 0, 'Ctrl+L should clear transcript');
    assert.equal(await exitBadge.textContent(), 'exit 0', 'Ctrl+L should reset exit code');

    // echo and whoami
    await input.fill('echo hello rc-sh');
    await input.press('Enter');
    assert.match(await history.textContent(), /hello rc-sh/);
    await input.fill('whoami');
    await input.press('Enter');
    assert.match(await history.textContent(), /rc@/);

    // mode and size commands
    await input.fill('mode light');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit [data-theme-mode="light"]').getAttribute('aria-pressed'), 'true', 'mode light should activate light mode');
    await input.fill('mode dark');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit [data-theme-mode="dark"]').getAttribute('aria-pressed'), 'true', 'mode dark should activate dark mode');

    await input.fill('size compact');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit [data-size-preset="0"]').getAttribute('aria-pressed'), 'true', 'size compact should activate preset 0');
    await input.fill('size default');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit [data-size-preset="1"]').getAttribute('aria-pressed'), 'true', 'size default should activate preset 1');

    // Theme help parity
    await input.fill('theme pink');
    await input.press('Enter');
    const pinkPresetValues = await page.locator('#rc-kit .sec[data-sec="theme"] input[data-k]').evaluateAll(inputs =>
      Object.fromEntries(inputs.filter(input => ['primary', 'userBubble', 'botBubble', 'pageBg'].includes(input.dataset.k)).map(input => [input.dataset.k, input.value]))
    );
    await input.fill('theme discord');
    await input.press('Enter');

    await input.fill('help theme');
    await input.press('Enter');
    const themeChoices = page.locator('#rc-kit .rc-command-theme-choice');
    assert.equal(await themeChoices.count(), 6, 'help theme should render six palette choices');
    const themeHelp = page.locator('#rc-kit .rc-command-theme-help').last();
    assert.equal(await themeHelp.locator('.rc-command-theme-choice').count(), 6, 'help theme should group six palette choices');
    assert.ok(await themeChoices.first().isVisible(), 'theme palette choices should be visible');
    await page.screenshot({path:path.join(ROOT, '.transfer', 'help-theme.png'), animations:'disabled'});

    const pinkChoice = themeHelp.locator('.rc-command-theme-choice[aria-label*="theme pink"]');
    assert.equal(await pinkChoice.count(), 1, 'theme help should expose a pink choice');
    await pinkChoice.click();
    const clickedPinkValues = await page.locator('#rc-kit .sec[data-sec="theme"] input[data-k]').evaluateAll(inputs =>
      Object.fromEntries(inputs.filter(input => ['primary', 'userBubble', 'botBubble', 'pageBg'].includes(input.dataset.k)).map(input => [input.dataset.k, input.value]))
    );
    assert.deepEqual(clickedPinkValues, pinkPresetValues, 'clicking pink should match theme pink');

    await input.fill('help palette');
    await input.press('Enter');
    assert.equal(await themeChoices.count(), 12, 'help palette should render the same six palette choices');
    const paletteHelp = page.locator('#rc-kit .rc-command-theme-help').last();
    const paletteChoices = paletteHelp.locator('.rc-command-theme-choice');
    assert.equal(await paletteChoices.count(), 6, 'help palette alias should render six palette choices');
    const keyboardPinkChoice = paletteHelp.locator('.rc-command-theme-choice[aria-label*="theme pink"]');
    await keyboardPinkChoice.focus();
    assert.equal(await keyboardPinkChoice.evaluate(button => button === button.getRootNode().activeElement), true, 'palette choices should be keyboard focusable');
    await keyboardPinkChoice.press('Enter');
    const keyboardPinkValues = await page.locator('#rc-kit .sec[data-sec="theme"] input[data-k]').evaluateAll(inputs =>
      Object.fromEntries(inputs.filter(input => ['primary', 'userBubble', 'botBubble', 'pageBg'].includes(input.dataset.k)).map(input => [input.dataset.k, input.value]))
    );
    assert.deepEqual(keyboardPinkValues, pinkPresetValues, 'keyboard pink choice should match theme pink');

    // Command chaining with && and dynamic CWD
    await input.fill('theme dark && tab text');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit [role="tab"][aria-selected="true"]').getAttribute('data-tab'), 'ocr');
    assert.equal(await cwdBadge.textContent(), '~ocr', 'cwd badge should update to ~ocr');

    // Failed && chain stops before next segment
    await input.fill('not-a-real-cmd && tab utilities');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit [role="tab"][aria-selected="true"]').getAttribute('data-tab'), 'ocr', 'failed && chain should stop');
    assert.equal(await exitBadge.textContent(), 'exit 127', 'unknown command should set exit 127');

    await input.fill('ocr off');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit input[data-k="wip"]').isChecked(), false);

    await input.fill('theme dark');
    await input.press('Enter');
    await input.press('ArrowUp');
    assert.equal(await input.inputValue(), 'theme dark', 'ArrowUp should restore the most recent command');

    await input.fill('assistant');
    await input.press('Enter');
    assert.equal(await page.locator('.rc-answer-host #ai-toggle').getAttribute('aria-expanded'), 'true');
    assert.equal(await terminal.isVisible(), true, 'command panel should stay open');
    await input.fill('assistant');
    await input.press('Enter');
    assert.equal(await page.locator('.rc-answer-host #ai-toggle').getAttribute('aria-expanded'), 'true');

    assert.equal(await terminal.isVisible(), true, 'command panel should stay open');
    await input.fill('music');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit #rc-music-toggle').getAttribute('aria-expanded'), 'true');
    assert.equal(await terminal.isVisible(), true, 'command panel should stay open');
    await input.fill('music');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit #rc-music-toggle').getAttribute('aria-expanded'), 'true');

    assert.equal(await terminal.isVisible(), true, 'command panel should stay open');
    await input.fill('not-a-command');
    await input.press('Enter');
    assert.match(await history.textContent(), /Không nhận ra/);

    // Rainbow animated theme mode (shell-only power feature)
    await input.fill('rainbow on');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit .w').evaluate(el => el.style.getPropertyValue('--rc-rainbow-speed')), '1.7s', 'default rainbow speed should be 1.7s');
    assert.equal(await page.locator('#rc-kit .w').getAttribute('data-rainbow-scope'), 'full', 'default rainbow scope should be full');
    await input.fill('rainbow speed 0.8');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit .w').evaluate(el => el.style.getPropertyValue('--rc-rainbow-speed')), '0.8s', 'rainbow speed should accept sub-second values');
    await input.fill('rainbow style neon && rainbow speed 3 && rainbow scope full && rainbow status');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit .w').getAttribute('data-rainbow'), 'on', 'rainbow should set data-rainbow="on"');
    assert.equal(await page.locator('#rc-kit .w').getAttribute('data-rainbow-scope'), 'full', 'rainbow scope full should reflect on .w');
    assert.equal(await page.locator('.rc-answer-host').getAttribute('data-rainbow'), 'on', 'rainbow should mirror data-rainbow="on" to .rc-answer-host');
    const panelGradients = await page.evaluate(() => {
      const kitRoot = document.querySelector('#rc-kit').shadowRoot;
      const aiRoot = document.querySelector('.rc-answer-host').shadowRoot;
      return {
        settings: getComputedStyle(kitRoot.querySelector('#panel')).backgroundImage,
        command: getComputedStyle(kitRoot.querySelector('#rc-command-panel')).backgroundImage,
        music: getComputedStyle(kitRoot.querySelector('#rc-music-settings')).backgroundImage,
        assistant: getComputedStyle(aiRoot.querySelector('#ai-panel')).backgroundImage,
      };
    });
    for (const [name, bg] of Object.entries(panelGradients)) {
      assert.match(bg, /linear-gradient\(135deg/, `${name} panel should have diagonal 135deg rainbow gradient background`);
    }
    const rainbowCssCheck = await page.evaluate(() => {
      const sheet = RC.themeSheet;
      if (!sheet) return {active: false, forwardLoop: false, diagonal: false, noPingPong: false, siteSurfaces: false};
      const rules = [...sheet.cssRules].map(rule => rule.cssText);
      const flowRule = rules.find(text => text.includes('@keyframes rc-rainbow-flow') && !text.includes('rc-rainbow-flow-bg')) || '';
      return {
        active: rules.some(text => text.includes('rc-rainbow-flow')),
        forwardLoop: flowRule.includes('200px 200px'),
        diagonal: rules.some(text => text.includes('135deg') && text.includes('400px 400px')),
        noPingPong: flowRule.length > 0 && !flowRule.includes('50% {'),
        siteSurfaces: rules.some(text => text.includes('rc-rainbow-flow-bg') && text.includes('.cl-card') && text.includes('.message-assistant')),
      };
    });
    assert.equal(rainbowCssCheck.active, true, 'rainbow should inject rc-rainbow-flow keyframes into RC.themeSheet');
    assert.equal(rainbowCssCheck.forwardLoop, true, 'rc-rainbow-flow should loop straight diagonally to 200px 200px');
    assert.equal(rainbowCssCheck.diagonal, true, 'RC.themeSheet should use 135deg diagonal 400px rainbow tiles');
    assert.equal(rainbowCssCheck.noPingPong, true, 'rc-rainbow-flow should not ping-pong at 50%');
    assert.equal(rainbowCssCheck.siteSurfaces, true, 'rainbow should apply moving rc-rainbow-flow-bg to site surfaces');
    assert.equal(await page.locator('#rc-kit .rc-rainbow-preview').count(), 1, 'rainbow status should render animated preview bar');
    await page.screenshot({path:path.join(ROOT, '.transfer', 'command-rainbow.png'), animations:'disabled'});

    await input.fill('rainbow off');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit .w').getAttribute('data-rainbow'), null, 'rainbow off should remove data-rainbow');
    assert.equal(await page.locator('.rc-answer-host').getAttribute('data-rainbow'), null, 'rainbow off should remove data-rainbow from .rc-answer-host');
    const rainbowCssOff = await page.evaluate(() => {
      const sheet = RC.themeSheet;
      if (!sheet) return false;
      return [...sheet.cssRules].some(rule => rule.cssText.includes('rc-rainbow-flow'));
    });
    assert.equal(rainbowCssOff, false, 'rainbow off should remove rc-rainbow-flow from RC.themeSheet');

    // Deep blur customizer (bypassing UI 20px cap)
    await input.fill('blur bg 45');
    await input.press('Enter');
    assert.equal(await page.evaluate(() => GM_getValue('chatKit').bgBlur), 45, 'blur bg 45 should persist past UI 20px cap');
    await input.fill('blur preset vapor');
    await input.press('Enter');
    const hasVaporSat = await page.evaluate(() => {
      const sheet = RC.themeSheet;
      if (!sheet) return false;
      return [...sheet.cssRules].some(rule => rule.cssText.includes('saturate(200%)'));
    });
    assert.equal(hasVaporSat, true, 'blur preset vapor should inject saturate(200%) into RC.themeSheet');
    await input.fill('blur status');
    await input.press('Enter');
    assert.match(await history.textContent(), /vapor|200%/);
    await input.fill('blur off');
    await input.press('Enter');
    assert.equal(await page.evaluate(() => GM_getValue('chatKit').bgBlur), 0, 'blur off should reset bgBlur');

    // Panic mode closes all panels & kills rainbow
    await input.fill('rainbow on');
    await input.press('Enter');
    await input.fill('panic');
    await input.press('Enter');
    assert.equal(await terminal.getAttribute('hidden'), '', 'panic should close command panel');
    assert.equal(await page.locator('#rc-kit #panel').evaluate(el => el.classList.contains('open')), false, 'panic should close settings panel');
    assert.equal(await page.locator('#rc-kit #rc-music-toggle').getAttribute('aria-expanded'), 'false', 'panic should close music panel');
    assert.equal(await page.locator('.rc-answer-host #ai-toggle').getAttribute('aria-expanded'), 'false', 'panic should close assistant panel');
    assert.equal(await page.locator('#rc-kit .w').getAttribute('data-rainbow'), null, 'panic should turn off rainbow');

    // Panic stealth hides dock and Alt+K restores it
    await page.keyboard.press('Alt+K');
    await page.waitForTimeout(100);
    await input.fill('panic --stealth');
    await input.press('Enter');
    assert.equal(await page.locator('#rc-kit .dock').getAttribute('hidden'), '', 'panic --stealth should hide dock');
    await page.keyboard.press('Alt+K');
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#rc-kit .dock').getAttribute('hidden'), null, 'Alt+K should restore dock');
    assert.equal(await page.locator('#rc-kit #panel').evaluate(el => el.classList.contains('open')), true, 'Alt+K should open settings after stealth');
    assert.equal(await terminal.getAttribute('hidden'), null, 'Alt+K should open command after stealth');

    // exit alias closes the panel
    await input.fill('exit');
    await input.press('Enter');
    assert.equal(await terminal.getAttribute('hidden'), '', 'exit alias should close command panel');

    await page.locator('#rc-kit #rk-close').click();
    await page.keyboard.press('Alt+K');
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#rc-kit #panel').evaluate(element => element.classList.contains('open')), true, 'Alt+K should open settings first');
    assert.equal(await page.locator('#rc-kit #rc-command-panel').getAttribute('hidden'), null);
    await page.keyboard.press('Escape');
    assert.equal(await terminal.getAttribute('hidden'), '', 'Escape should close command panel');
    assert.equal(await command.isVisible(), true);

    await page.setViewportSize({width:360, height:640});
    await page.waitForTimeout(100);
    const narrowCommand = await command.boundingBox();
    const narrowAssistant = await assistant.boundingBox();
    assert.ok(narrowCommand && narrowAssistant && narrowCommand.y < narrowAssistant.y, 'narrow launchers should keep Command above Assistant');
    await command.click();
    await input.fill('status');
    await input.press('Enter');
    await input.fill('help theme');
    await input.press('Enter');
    await input.fill('th');
    await page.waitForTimeout(50);
    const narrowThemeHelp = page.locator('#rc-kit .rc-command-theme-help').last();
    assert.equal(await narrowThemeHelp.locator('.rc-command-theme-choice').count(), 6, 'narrow theme help should keep all six choices');
    await page.screenshot({path:path.join(ROOT, '.transfer', 'help-theme-narrow.png'), animations:'disabled'});
    const narrowOverflow = await page.locator('#rc-kit #rc-command-panel').evaluate(panelElement => {
      const bodyElement = panelElement.querySelector('.rc-command-body');
      const gridElement = panelElement.querySelector('.rc-command-theme-grid');
      const panelRect = panelElement.getBoundingClientRect();
      return {
        viewport: window.innerWidth,
        pageScrollWidth: document.documentElement.scrollWidth,
        panelRight: panelRect.right,
        bodyOverflow: bodyElement.scrollWidth - bodyElement.clientWidth,
        gridOverflow: gridElement.scrollWidth - gridElement.clientWidth,
      };
    });
    assert.ok(narrowOverflow.pageScrollWidth <= narrowOverflow.viewport + 1, 'narrow picker should not create page horizontal overflow');
    assert.ok(narrowOverflow.panelRight <= narrowOverflow.viewport + 1, 'narrow picker should fit within the viewport');
    assert.ok(narrowOverflow.bodyOverflow <= 1, 'narrow command body should not overflow horizontally');
    assert.ok(narrowOverflow.gridOverflow <= 1, 'narrow theme choices should not overflow horizontally');
    console.log('PASS: rc-sh terminal shell, autocomplete/ghost, shortcuts, chaining, new commands, visual theme help, narrow overflow, and launcher ordering');
  } finally {
    await ctx.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
