// Test-only file copied into a temporary checkout of the watch project.
using Toybox.Test as Test;
using Toybox.Lang as Lang;
using Toybox.PersistedContent as Pc;
using Toybox.Communications as Comm;
using Toybox.System as Sys;
using Toybox.WatchUi as Ui;
(:test)
function nativeHandoffSymbols(logger as Test.Logger) as Lang.Boolean {
    Test.assert(Pc has :Workout);
    Test.assert(Comm has :HTTP_RESPONSE_CONTENT_TYPE_FIT);
    Test.assert(Sys has :exitTo);
    Test.assert(Ui has :BehaviorDelegate);
    Test.assert(Ui has :Menu2);
    return true;
}
