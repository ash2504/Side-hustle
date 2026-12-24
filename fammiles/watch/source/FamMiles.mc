using Toybox.Application;
using Toybox.ActivityMonitor;
using Toybox.Graphics as G;
using Toybox.Timer;
using Toybox.WatchUi as UI;

class FamMilesApp extends Application.AppBase {
    function initialize() { AppBase.initialize(); }
    function getInitialView() {
        var screen = new StepsView();
        return [screen, new StepsInput(screen)];
    }
}

class StepsInput extends UI.BehaviorDelegate {
    var screen;
    function initialize(view) {
        BehaviorDelegate.initialize();
        screen = view;
    }
    function onSelect() { return screen.allow(); }
    function onTap(event) { return screen.allow(); }
}

class StepsView extends UI.View {
    var allowed = false;
    var timer = new Timer.Timer();
    function initialize() { View.initialize(); }
    function allow() {
        if (!allowed) {
            allowed = true;
            timer.start(method(:refresh), 5000, true);
        }
        refresh();
        return true;
    }
    function refresh() { UI.requestUpdate(); }
    function onHide() { timer.stop(); }
    function onShow() {
        if (allowed) { timer.start(method(:refresh), 5000, true); }
    }
    function label(dc, y, font, text, color) {
        dc.setColor(color, G.COLOR_TRANSPARENT);
        dc.drawText(195, y, font, text, G.TEXT_JUSTIFY_CENTER | G.TEXT_JUSTIFY_VCENTER);
    }
    function onUpdate(dc) {
        dc.setColor(G.COLOR_WHITE, 0x061C1D);
        dc.clear();
        dc.setPenWidth(8);
        dc.setColor(0x174440, G.COLOR_TRANSPARENT);
        dc.drawCircle(195,195,181);
        label(dc,72,G.FONT_MEDIUM,"FamMiles",0x70EDC4);
        if (!allowed) {
            label(dc,145,G.FONT_SMALL,"Show today's steps?",G.COLOR_WHITE);
            label(dc,192,G.FONT_XTINY,"Only on this watch",0xB2CECA);
            dc.setColor(0xFFB954,G.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle(76,236,238,58,29);
            label(dc,265,G.FONT_SMALL,"Tap to allow",0x061C1D);
            return;
        }
        var info = ActivityMonitor.getInfo();
        var steps = info.steps;
        if (steps == null) {
            label(dc,195,G.FONT_SMALL,"Steps unavailable",G.COLOR_WHITE);
            return;
        }
        var goal = info.stepGoal;
        if (goal != null && goal > 0) {
            var span = (steps * 360.0 / goal).toNumber();
            if (span >= 360) { span = 359; }
            if (span > 0) {
                dc.setColor(0x70EDC4,G.COLOR_TRANSPARENT);
                dc.drawArc(195,195,181,G.ARC_CLOCKWISE,90,90-span);
            }
            label(dc,305,G.FONT_XTINY,"Goal " + goal.toString(),0xB2CECA);
        }
        label(dc,156,G.FONT_NUMBER_HOT,steps.toString(),G.COLOR_WHITE);
        label(dc,211,G.FONT_XTINY,"STEPS TODAY",0xB2CECA);
        label(dc,262,G.FONT_SMALL,(steps/1000.0).format("%.2f") + " virtual km",0xFFB954);
    }
}
