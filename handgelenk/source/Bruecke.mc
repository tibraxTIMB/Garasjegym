using Toybox.Application as App;
using Toybox.Communications as C;
using Toybox.Time as Time;
using Toybox.Time.Gregorian as Calendar;
using Toybox.Lang as L;
using Toybox.WatchUi as Ui;
using Toybox.System as Sys;
using Toybox.PersistedContent as Pc;
// Fixed default GG endpoint; no API key, user password or bearer token in source.
// Explicit alternate test URL remains possible; credentials are bound to exact URL at launch.
class Bruecke {
    // NATIVWERK pilot: immutable, synthetic workout; no user token transmitted.
    var nativePilot=null;
    // N09B: separate authenticated private workout from the public synthetic pilot.
    var nativeWorkout=null;var nativePlanId=null;var nativeRequestedId=null;var nativeRequestedDevice=null;var nativeRequestedDay=null;
    // Fast conservative shape check; exact exercise mapping remains the server's job.
    // Do not offer a native strength handoff for a composite or ambiguous dose.
    function nativeStrengthShape(p){
        if(!(p instanceof L.Dictionary)||p["version"]!=1||!(p["format"] instanceof L.String)||!p["format"].equals("Strength")){return false;}
        var parts=p["parts"];
        if(!(parts instanceof L.Array)||parts.size()!=1){return false;}
        var part=parts[0];
        if(!(part instanceof L.Dictionary)||!(part["format"] instanceof L.String)||!part["format"].equals("Strength")||part["mode"]!=6||part["warm"]!=false||part["transition"]!=0){return false;}
        var engineSpec=p["engine"];
        if(engineSpec!=null&&(!(engineSpec instanceof L.Dictionary)||(engineSpec["participation"]!=null&&!engineSpec["participation"].equals("individual")))){return false;}
        var items=part["items"];
        if(!(items instanceof L.Array)||items.size()==0){return false;}
        var total=0;
        for(var i=0;i<items.size();i+=1){
            var it=items[i];
            if(!(it instanceof L.Dictionary)||!(it["id"] instanceof L.String)||it["id"].length()==0){return false;}
            var sets=it["sets"];var reps=it["reps"];var kg=it["kg"];
            if(!(sets instanceof L.Number)||sets<1||sets>40||!(reps instanceof L.Number)||reps<1||reps>999){return false;}
            if(!(kg instanceof L.Number)&&!(kg instanceof L.Float)&&!(kg instanceof L.Double)&&!(kg instanceof L.Long)){return false;}
            if(!(kg>=0&&kg<=453.5)||it["durationSeconds"]!=null||it["distanceMeters"]!=null||it["calories"]!=null){return false;}
            if(it["roundReps"]!=null&&(!(it["roundReps"] instanceof L.Array)||it["roundReps"].size()>0)){return false;}
            if(it["slot"]!=null&&(!(it["slot"] instanceof L.String)||it["slot"].length()>0)){return false;}
            total+=sets;
            if(total*2-1>40){return false;}
        }
        return true;
    }
    function nativeWorkoutHint(p){
        if(p==null){return null;}
        var same=nativeRequestedId!=null&&p["planId"]!=null&&nativeRequestedId.equals(p["planId"])&&nativeResponseCurrent();
        if(same&&busy&&status.equals("Garmin: hentar styrke")){return "Hentar Garmin-økt";}
        if(nativeWorkoutReady(p)){return "Garmin klar · meny";}
        if(same&&status.equals("Garmin: økta er ikkje på sida")){return "Hent økter på nytt";}
        if(same&&status.find("Garmin:")==0){return "Bruk Start økt";}
        // Make the supported native route discoverable before the first download.
        if(nativeWorkoutEligible(p)){return "Garmin styrke · meny";}
        return null;
    }
    function nativeWorkoutEligible(p){
        if(busy){return false;}
        if(token==null){return false;}
        if(deviceId==null){return false;}
        if(authDenied){return false;}
        if(!validUrl()){return false;}
        if(showingFavorites){return false;}
        if(cachedDay==null){return false;}
        if(!cachedDay.equals(day())){return false;}
        if(cachedLevel==null){return false;}
        if(!cachedLevel.equals(selectedLevel())){return false;}
        if(cachedVariant==null){return false;}
        if(!cachedVariant.equals(selectedVariant())){return false;}
        if(!nativeStrengthShape(p)){return false;}
        if(!(p["planId"] instanceof L.String)){return false;}
        return p["planId"].length()==32;
    }
    function nativeWorkoutReady(p){
        if(!nativeWorkoutEligible(p)){return false;}
        if(nativeWorkout==null){return false;}
        if(nativePlanId==null){return false;}
        if(!nativePlanId.equals(p["planId"])){return false;}
        if(nativeRequestedDevice==null){return false;}
        if(!nativeRequestedDevice.equals(deviceId)){return false;}
        if(nativeRequestedDay==null){return false;}
        return nativeRequestedDay.equals(day());
    }
    function nativeResponseCurrent(){
        if(nativeRequestedId==null){return false;}
        if(nativeRequestedDevice==null){return false;}
        if(deviceId==null){return false;}
        if(!nativeRequestedDevice.equals(deviceId)){return false;}
        if(nativeRequestedDay==null){return false;}
        return nativeRequestedDay.equals(day());
    }
    function downloadNativeWorkout(p){
        if(!nativeWorkoutEligible(p)){return;}
        nativeWorkout=null;nativePlanId=null;nativeRequestedId=p["planId"];nativeRequestedDevice=deviceId;nativeRequestedDay=day();
        busy=true;requestAction="native";status="Garmin: hentar styrke";Ui.requestUpdate();
        var headers={"Authorization"=>"Bearer "+token,"Accept"=>"application/octet-stream"};
        try{C.makeWebRequest(endpoint+"/native-fit",{"planId"=>nativeRequestedId,"day"=>nativeRequestedDay,"level"=>cachedLevel,"variant"=>cachedVariant,"offset"=>pageOffset.toString(),"restSeconds"=>"60"},{:method=>C.HTTP_REQUEST_METHOD_GET,:headers=>headers,:responseType=>C.HTTP_RESPONSE_CONTENT_TYPE_FIT},method(:nativeWorkoutDone));}
        catch(e){busy=false;status="Garmin: nettfeil";Ui.requestUpdate();}
    }
    function nativeWorkoutDone(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void{
        busy=false;nativeWorkout=null;nativePlanId=null;
        try{
            if(code==200&&data instanceof Pc.Iterator&&nativeResponseCurrent()){
                var item=data.next();var expected="GG "+nativeRequestedId.substring(0,12);
                // The bridge returns one workout. Never arm a partial or ambiguous batch.
                if(item instanceof Pc.Workout&&item.getName().equals(expected)&&data.next()==null){nativeWorkout=item;nativePlanId=nativeRequestedId;status="Garmin: styrke klar";}
                else{status="Garmin: feil innhald";}
            }else{status=code==404?"Garmin: økta er ikkje på sida":code==422?"Garmin: økta passar ikkje":code==503?"Garmin: ikkje tilgjengeleg":"Garmin: kunne ikkje hente";}
        }catch(e){status="Garmin: importfeil";}
        Ui.requestUpdate();
    }
    function launchNativeWorkout(p){
        if(!nativeWorkoutReady(p)){return;}
        // Persist a launch INTENT, not proof of a completed Garmin activity.
        // Never overwrite an unresolved receipt. No credentials in the receipt.
        var previous=null;
        try{
            var now=Time.now().value();
            previous=App.Storage.getValue("hgNativeLaunch1");
            var receipts=[];
            if(previous!=null){
                if(!(previous instanceof L.Array)){status="Garmin: kvitteringsfeil";Ui.requestUpdate();return;}
                var saved=previous as L.Array;
                for(var j=0;j<saved.size();j+=1){receipts.add(saved[j]);}
            }
            if(receipts.size()>=12){status="Garmin: synk kvitteringar";Ui.requestUpdate();return;}
            var attempt=p["planId"]+"-"+now.toString();
            for(var i=0;i<receipts.size();i+=1){var old=receipts[i];if(old instanceof L.Dictionary&&old["attemptId"] instanceof L.String&&old["attemptId"].equals(attempt)){status="Garmin: start registrert";Ui.requestUpdate();return;}}
            receipts.add({"version"=>1,"attemptId"=>attempt,"planId"=>p["planId"],"deviceId"=>deviceId,"url"=>endpoint,"launchEpoch"=>now,"workoutDate"=>day(),"restSeconds"=>60,"workoutName"=>"GG "+p["planId"].substring(0,12),"state"=>"launch-intent"});
            App.Storage.setValue("hgNativeLaunch1",receipts);
        }catch(e){status="Garmin: kvittering feila";Ui.requestUpdate();return;}
        var item=nativeWorkout;var originalId=nativePlanId;nativeWorkout=null;nativePlanId=null;
        try{Sys.exitTo(item.toIntent());}catch(e){
            // Only a synchronous launch error proves no chooser took over.
            // Retain accepted intents even if the user later cancels in Garmin.
            try{
                if(previous==null){App.Storage.deleteValue("hgNativeLaunch1");}
                else{App.Storage.setValue("hgNativeLaunch1",previous);}
                nativeWorkout=item;nativePlanId=originalId;
                status="Garmin: prøv start igjen";
            }catch(writeError){status="Garmin: kvittering ventar";}
            Ui.requestUpdate();
        }
    }
    var nativeReceiptPending=null;var nativeReceiptAt=null;var nativeReceiptCursor=0;
    function syncNativeReceipt(){
        if(busy){return;}
        if(token==null){return;}
        if(deviceId==null){return;}
        if(authDenied){return;}
        // Receipt timestamps are wall-clock UTC; retry spacing is elapsed time.
        var now=Sys.getTimer();
        if(nativeReceiptAt!=null){
            var elapsed=now.toLong()-nativeReceiptAt.toLong();
            if(elapsed<0){elapsed+=4294967296l;} // signed system timer rollover
            if(elapsed<60000){return;}
        }
        nativeReceiptAt=now;
        try{
            var rows=App.Storage.getValue("hgNativeLaunch1");
            if(!(rows instanceof L.Array)||rows.size()==0){return;}
            for(var n=0;n<rows.size();n+=1){
                var i=(nativeReceiptCursor+n)%rows.size();var r=rows[i];
                // Keep unknown rows intact, but do not let one block the rest of the queue.
                if(!(r instanceof L.Dictionary)||!(r["deviceId"] instanceof L.String)||!(r["url"] instanceof L.String)||!(r["attemptId"] instanceof L.String)||r["attemptId"].length()==0){continue;}
                if(!r["deviceId"].equals(deviceId)){continue;}
                if(!r["url"].equals(endpoint)){continue;}
                nativeReceiptCursor=i;nativeReceiptPending=r["attemptId"];
                if(!request("nativeReceipt",r,method(:nativeReceiptDone))){nativeReceiptPending=null;}
                return;
            }
        }catch(e){nativeReceiptPending=null;status="Garmin: kvitteringsfeil";}
    }
    function nativeReceiptDone(code,data){
        busy=false;
        var pending=nativeReceiptPending;nativeReceiptPending=null;
        if(code!=200){
            // A rejected row can age out or have no matching server plan.
            // Keep it, but let newer rows sync before cycling back to it.
            if(pending!=null&&(code==400||code==409)){nativeReceiptCursor+=1;}
            status="Garmin: kvittering ventar";Ui.requestUpdate();return;
        }
        if(!(data instanceof L.Dictionary)||data["received"]!=true||pending==null||!pending.equals(data["attemptId"])||deviceId==null||!deviceId.equals(data["deviceId"])){status="Garmin: kvittering ikkje stadfesta";Ui.requestUpdate();return;}
        try{
            var rows=App.Storage.getValue("hgNativeLaunch1");var keep=[];
            if(!(rows instanceof L.Array)){return;}
            for(var i=0;i<rows.size();i+=1){
                var r=rows[i];
                if(r instanceof L.Dictionary&&pending.equals(r["attemptId"])&&deviceId.equals(r["deviceId"])&&endpoint.equals(r["url"])){continue;}
                keep.add(r);
            }
            App.Storage.setValue("hgNativeLaunch1",keep);nativeReceiptCursor=0;status="Garmin: kvittering sendt";
        }catch(e){status="Garmin: kvittering ventar";}
        Ui.requestUpdate();
    }
    function downloadNativePilot(){
        if(busy){return;}
        nativePilot=null;busy=true;requestAction="nativePilot";status="Native: hentar test";
        try{C.makeWebRequest("https://raw.githubusercontent.com/tibraxTIMB/Garasjegym/1c964b3e19d60ac08f1bebc9f2e8998dd09c63c3/handgelenk/nativwerk/pilot.fit",null,{:method=>C.HTTP_REQUEST_METHOD_GET,:responseType=>C.HTTP_RESPONSE_CONTENT_TYPE_FIT},method(:nativePilotDone));}
        catch(e){busy=false;status="Native: ikkje stotta";}
        Ui.requestUpdate();
    }
    function nativePilotDone(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void{
        busy=false;nativePilot=null;
        try{if(code==200&&data instanceof Pc.Iterator){var item=data.next();if(item instanceof Pc.Workout&&item.getName().equals("NW BENCH PILOT")){nativePilot=item;status="Native: test klar";}else{status="Native: feil innhald";}}else{status="Native: feil "+code.toString();}}catch(e){status="Native: importfeil";}
        Ui.requestUpdate();
    }
    function launchNativePilot(){
        if(busy||nativePilot==null){return;}
        try{Sys.exitTo(nativePilot.toIntent());}catch(e){status="Native: startfeil";Ui.requestUpdate();}
    }
    var endpoint="https://izwzwvlexqxqewzijhhd.supabase.co/functions/v1/garasjegym-watch";var token=null;var deviceId=null;var plans=[];var status="GG ikkje para";
    var favorites=[];var showingFavorites=false;var requestedFavorites=false;var catalogueRevision=null;
    var ggHistory=[];var ggHistoryPos=0;var ggHistoryOffset=0;var ggHistoryMore=false;var ggHistoryWanted=null;var ggHistoryRequested=0;var ggHistoryStatus="Ikkje henta";var ggHistoryOlder=false;
    var pairDisplay=null;var pairSecret=null;var pairDeadline=0;var lastPairPoll=0;
    var authAt=0;var authDenied=false;var authStorageFault=false;var saveGate=null;var saveGateAt=0;
    var fetchedAt=0;var cachedLevel=null;var cachedVariant=null;var requestedLevel=null;var requestedVariant=null;
    var probeStatus="Nett ikkje testa";var probeCode=null;var probeAt=0;var probeBusy=false;
    var busy=false;var requestAction="";var manualJournal=null;var manualDrain=false;var saveFailures=0;var saveFailedAt=0;var pendingJournal=null;var pendingId=null;var cachedDay=null;var requestedDay=null;var lastRefresh=0;var unavailable=0;var dailyUnavailable=null;var morePlans=false;var pageOffset=0;var requestedOffset=0;var nextOffset=null;
    var remoteDesign=null;var remoteRevision=0;var pendingDesign=null;var pendingRevision=0;var designAt=0;var designDevice=null;var designRequestDevice=null;var designFailures=0;
    function validDesign(d){
        return d instanceof L.Dictionary && d["accent"] instanceof L.String && (d["accent"].equals("orange")||d["accent"].equals("blue")||d["accent"].equals("white")||d["accent"].equals("red")) && d["largeTimer"] instanceof L.Boolean && d["ring"] instanceof L.Boolean && d["showPulse"] instanceof L.Boolean && d["showNext"] instanceof L.Boolean && (d["showGraph"]==null||d["showGraph"] instanceof L.Boolean) && (d["highContrast"]==null||d["highContrast"] instanceof L.Boolean) && (d["pageProfile"]==null||(d["pageProfile"] instanceof L.String&&(d["pageProfile"].equals("local")||d["pageProfile"].equals("focus")||d["pageProfile"].equals("performance")||d["pageProfile"].equals("complete"))));
    }
    function designValue(key,fallback){if(token==null||deviceId==null||designDevice==null||!deviceId.equals(designDevice)||remoteDesign==null){return fallback;}var value=remoteDesign[key];return value==null?fallback:value;}
    function refreshDesign(){if(busy||token==null||deviceId==null){return;}designAt=0;designTick();}
    function designTick(){
        if(token==null||deviceId==null){return;}
        if(designDevice==null||!deviceId.equals(designDevice)){
            remoteDesign=null;remoteRevision=0;pendingDesign=null;pendingRevision=0;designAt=0;designFailures=0;designDevice=deviceId;
            try{var r=App.Storage.getValue("hgRemoteDesign1");if(r instanceof L.Dictionary&&r["device"] instanceof L.String&&r["device"].equals(deviceId)&&r["revision"] instanceof L.Number&&r["revision"]>0&&validDesign(r["design"])){remoteDesign=r["design"];remoteRevision=r["revision"];}}catch(e){}
        }
        if(pendingDesign!=null&&pendingRevision>remoteRevision){
            try{App.Storage.setValue("hgRemoteDesign1",{"device"=>deviceId,"revision"=>pendingRevision,"design"=>pendingDesign});remoteDesign=pendingDesign;remoteRevision=pendingRevision;designAt=0;}catch(e){status="Design ikkje lagra";designFailures=minValue(4,designFailures+1);}
            pendingDesign=null;pendingRevision=0;Ui.requestUpdate();
        }
        var now=Time.now().value();
        if(!busy&&(designAt==0||now-designAt<0||now-designAt>=(designFailures==0?120:minValue(900,120*(designFailures+1))))){designAt=now;designRequestDevice=deviceId;if(!request("design",{"appliedRevision"=>remoteRevision},method(:designDone))){designFailures=minValue(4,designFailures+1);}}
    }
    function designDone(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void{
        busy=false;
        if(designRequestDevice==null||deviceId==null||!deviceId.equals(designRequestDevice)){return;}
        if(code==200&&data instanceof L.Dictionary&&data["revision"] instanceof L.Number&&data["revision"]>remoteRevision&&validDesign(data["design"])){pendingDesign=data["design"];pendingRevision=data["revision"];}
        if(code==200&&data instanceof L.Dictionary&&data["revision"] instanceof L.Number&&data["revision"]>=remoteRevision&&(data["revision"]==remoteRevision||validDesign(data["design"]))){designFailures=0;status=pendingDesign!=null?"GG design motteke":"GG design stadfesta";}else if(code==401||code==403){authAt=0;authDenied=true;status="GG tilgang avvist";}else{designFailures=minValue(4,designFailures+1);status="GG design ikkje tilgjengeleg";}Ui.requestUpdate();
    }
    // A failed storage read is not evidence that the watch is unpaired.
    function restoreAuthStorage(){
        try{
            var auth=App.Storage.getValue("hgBridgeAuth");
            if(auth instanceof L.Dictionary&&auth["url"] instanceof L.String&&auth["url"].equals(endpoint)&&auth["token"] instanceof L.String&&auth["token"].length()>0&&auth["deviceId"] instanceof L.String&&auth["deviceId"].length()>0){
                token=auth["token"];deviceId=auth["deviceId"];
            }
            authStorageFault=false;return true;
        }catch(e){authStorageFault=true;status="GG lagring utilgjengeleg";return false;}
    }
    function initialize(){
        var u=safeProperty("bridgeUrl","");if(u instanceof L.String&&u.length()>0){endpoint=u as L.String;}
        if(!restoreAuthStorage()){return;}
        try{
            if(token!=null){
                var raw=App.Storage.getValue("hgBridgePlans");
                if(raw!=null){var cache=raw as L.Dictionary;if(cache["deviceId"].equals(deviceId)){plans=cache["plans"] as L.Array;cachedDay=cache["day"];dailyUnavailable=cache["dailyUnavailable"];cachedLevel=cache["level"];cachedVariant=cache["variant"];catalogueRevision=cache["revision"];nextOffset=cache["nextOffset"];morePlans=nextOffset!=null;fetchedAt=0;}}
                loadFavorites();status="GG nøkkel lagra";publishGlance();
            }
        }catch(e){status="GG OPPSETTFEIL";}
        if(token==null){clearGlance();restoreChallenge();}
        else{dualRestoreClose();}
    }
    function restoreChallenge(){
        try{
            var raw=App.Storage.getValue("hgPairPending1");
            if(raw instanceof L.Dictionary&&raw["url"] instanceof L.String&&raw["url"].equals(endpoint)&&raw["code"] instanceof L.String&&(raw["code"].length()==12||raw["code"].length()==6)&&raw["secret"] instanceof L.String&&raw["secret"].length()==43){
                pairDisplay=raw["code"];pairSecret=raw["secret"];pairDeadline=raw["deadline"];lastPairPoll=0;
            }
        }catch(e){}
    }
    function clearChallenge(){
        pairDisplay=null;pairSecret=null;pairDeadline=0;lastPairPoll=0;
        try{App.Storage.deleteValue("hgPairPending1");}catch(e){}
    }
    // Garmin's app-scoped ID is stable across reinstalls, but is not a credential.
    function physicalIdentity(){
        try{var settings=Sys.getDeviceSettings();if(settings has :uniqueIdentifier){return settings.uniqueIdentifier;}}catch(e){}
        return null;
    }
    function beginChallenge(){
        if(busy){return;}
        if(pairSecret!=null){pollChallenge();return;}
        if(request("pairStart",{"physicalId"=>physicalIdentity(),"codeFormat"=>"digits6"},method(:challengeStarted))){status="Lagar kode";}
        Ui.requestUpdate();
    }
    function challengeStarted(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void {
        busy=false;
        if(code==200&&data instanceof L.Dictionary&&data["code"] instanceof L.String&&(data["code"].length()==12||data["code"].length()==6)&&data["pollToken"] instanceof L.String&&data["pollToken"].length()==43){
            try{
                pairDisplay=data["code"];pairSecret=data["pollToken"];pairDeadline=Time.now().value()+(data["code"].length()==6?300:600);lastPairPoll=0;
                App.Storage.setValue("hgPairPending1",{"url"=>endpoint,"code"=>pairDisplay,"secret"=>pairSecret,"deadline"=>pairDeadline});
                status="Stadfest i GG";
            }catch(e){clearChallenge();status="Kode ikkje lagra";}
        }else{status="Paring feil "+code.toString();}
        Ui.requestUpdate();
    }
    function pollChallenge(){
        if(busy||pairSecret==null){return;}
        lastPairPoll=Time.now().value();
        request("pairPoll",{"pollToken"=>pairSecret},method(:challengePolled));
        Ui.requestUpdate();
    }
    function challengePolled(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void {
        busy=false;
        if(code==200&&data instanceof L.Dictionary){
            if(data["pending"]==true){status="Vent på stadfesting";}
            else if(data["token"] instanceof L.String&&data["token"].equals(pairSecret)&&data["deviceId"] instanceof L.String){paired(code,data);if(token!=null){clearChallenge();}return;}
            else{status="GG svarfeil";}
        }else if(code==404||code==403){clearChallenge();status="Kode utløpt / sperra";}
        else{status="Paring feil "+code.toString();}
        Ui.requestUpdate();
    }
    function pairingTick(){
        if(token==null&&pairSecret!=null&&!busy&&Time.now().value()-lastPairPoll>=5){pollChallenge();}
    }
    // Independent states: paired phone, available transport, HTTP probe, and GG authentication.
    function phoneConnected(){try{return Sys.getDeviceSettings().phoneConnected;}catch(e){return false;}}
    function networkAvailable(){try{return Sys.getDeviceSettings().connectionAvailable;}catch(e){return false;}}
    function phoneLabel(){return phoneConnected()?"Telefon tilkopla":"Telefon fråkopla";}
    function ggLabel(){
        if(!validUrl()){return "GG adresse manglar";}
        if(token==null&&status.equals("GG ikkje para")){return "GG ikkje para";}
        return status;
    }
    function authFresh(){var age=Time.now().value()-authAt;return token!=null&&!authDenied&&authAt>0&&age>=0&&age<=300;}
    function authLabel(){
        if(authStorageFault){return "Paring kan ikkje lesast";}
        if(!validUrl()){return "GG adresse manglar";}
        if(authDenied){return "GG tilgang avvist";}
        if(authFresh()){return "GG verifisert";}
        if(token==null){return pairSecret!=null?"Paring ventar":"GG ikkje para";}
        if(!networkAvailable()){return "Para · utan nett";}
        return "Para · ikkje verifisert";
    }
    function checkAuth(){
        if(busy){return false;}
        if(token==null){status=authStorageFault?"GG lagring utilgjengeleg":"GG ikkje para";Ui.requestUpdate();return false;}
        return request("status",{"physicalId"=>physicalIdentity()},method(:authDone));
    }
    function authDone(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void {
        busy=false;
        if(code==200&&data instanceof L.Dictionary&&data["authenticated"]==true&&data["deviceId"] instanceof L.String&&data["deviceId"].equals(deviceId)){
            authAt=Time.now().value();authDenied=false;readSaveGate(data);status=saveGate==false?"GG pilot – lokal logg":"GG verifisert";
        }else{authAt=0;authDenied=code==401||code==403;status=authDenied?"GG tilgang avvist":"GG statusfeil";}
        var queued=manualJournal;manualJournal=null;
        if(queued!=null&&code==200&&authFresh()){
            if(saveGate==true){sendPendingManual(queued);return;}
            status=saveGate==false?"GG lagring er sperra":"GG lagring ikkje avklart";
        }
        Ui.requestUpdate();
    }
    function readSaveGate(data){
        if(data["saveEnabled"]==true||data["saveEnabled"]==false){saveGate=data["saveEnabled"];saveGateAt=Time.now().value();}
    }
    function probeLabel(){
        if(probeBusy){return "Testar nettet…";}
        if(probeAt>0&&Time.now().value()-probeAt>300){return "Nett: eldre test";}
        return probeStatus;
    }
    function probeFresh(){var age=Time.now().value()-probeAt;return !probeBusy&&probeAt>0&&age>=0&&age<=300&&probeStatus.equals("Nett svarar");}
    function probeReady(){
        if(busy||probeBusy){return false;}
        if(!networkAvailable()){probeStatus="Ingen nettveg";probeCode=null;probeAt=Time.now().value();Ui.requestUpdate();return false;}
        return true;
    }
    function probe(){
        if(!probeReady()){return;}
        probeBusy=true;busy=true;requestAction="probe";probeCode=null;probeStatus="Testar nettet…";Ui.requestUpdate();
        // Deliberately public, read-only, small JSON; never use GG headers or device credentials.
        try{
            C.makeWebRequest("https://api.github.com/repos/tibraxTIMB/Garasjegym/contents/handgelenk/integration/phone-probe.json?ref=feature%2Fhandgelenk-uhrwerk",null,
                {:method=>C.HTTP_REQUEST_METHOD_GET,:headers=>{"Accept"=>"application/json"},:responseType=>C.HTTP_RESPONSE_CONTENT_TYPE_JSON},method(:probeDone));
        }catch(e){probeBusy=false;busy=false;probeStatus="Nettfeil";probeAt=Time.now().value();Ui.requestUpdate();}
    }
    function probeDone(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void {
        busy=false;probeBusy=false;probeCode=code;probeAt=Time.now().value();
        if(code==200&&data instanceof L.Dictionary&&data["path"] instanceof L.String&&data["path"].equals("handgelenk/integration/phone-probe.json")){
            probeStatus="Nett svarar";
        }else{probeStatus="Nettfeil "+code.toString();}
        Ui.requestUpdate();
    }
    function clearGlance(){try{App.Storage.deleteValue("hgGlancePlan1");}catch(e){}}
    function publishGlance(){
        try{
            var p=plans.size()==0?null:plans[recommendedIndex()];
            if(p==null||p["kind"].equals("library")){clearGlance();return;}
            var name=p["title"];var n=minValue(48,name.length());
            App.Storage.setValue("hgGlancePlan1",{"title"=>name.substring(0,n),"kind"=>p["kind"],"day"=>cachedDay,"scheduled"=>p["scheduledDate"]});
        }catch(e){clearGlance();}
    }
    function restoreFirst(){
        if(busy){return;}
        if(pageOffset==0&&!showingFavorites){return;}
        if(showingFavorites){plans=[];nextOffset=null;morePlans=false;pageOffset=0;showingFavorites=false;catalogueRevision=null;}
        try{var raw=App.Storage.getValue("hgBridgePlans");if(raw!=null){var cache=raw as L.Dictionary;if(cache["deviceId"].equals(deviceId)){plans=cache["plans"] as L.Array;cachedDay=cache["day"];dailyUnavailable=cache["dailyUnavailable"];cachedLevel=cache["level"];cachedVariant=cache["variant"];catalogueRevision=cache["revision"];nextOffset=cache["nextOffset"];morePlans=nextOffset!=null;pageOffset=0;fetchedAt=0;}}}catch(e){status="GG cachefeil";}
    }
    function loadFavorites(){
        favorites=[];
        try{var raw=App.Storage.getValue("hgFav1");if(raw instanceof L.Dictionary&&raw["device"] instanceof L.String&&raw["device"].equals(deviceId)&&raw["ids"] instanceof L.Array&&raw["ids"].size()<=24){favorites=raw["ids"];}}catch(e){}
    }
    function favoriteIndex(id){
        if(id==null){return -1;}
        for(var i=0;i<favorites.size();i+=1){if(favorites[i].equals(id)){return i;}}
        return -1;
    }
    function isFavorite(plan){return plan!=null&&favoriteIndex(plan["wodId"])>=0;}
    function toggleFavorite(plan){
        if(busy||deviceId==null||plan==null||!(plan["wodId"] instanceof L.String)){return;}
        var id=plan["wodId"];var idx=favoriteIndex(id);var next=[];
        if(idx<0&&favorites.size()>=24){status="24 favorittar – fullt";Ui.requestUpdate();return;}
        for(var i=0;i<favorites.size();i+=1){if(i!=idx){next.add(favorites[i]);}}
        if(idx<0){next.add(id);}
        try{
            App.Storage.setValue("hgFav1",{"device"=>deviceId,"ids"=>next});favorites=next;status=idx<0?"Favoritt lagra":"Favoritt fjerna";
            if(showingFavorites&&idx>=0){
                var remaining=[];
                for(var j=0;j<plans.size();j+=1){if(!plans[j]["wodId"].equals(id)){remaining.add(plans[j]);}}
                plans=remaining;nextOffset=null;morePlans=false;catalogueRevision=null;
            }
        }
        catch(e){status="Favoritt ikkje lagra";}
        Ui.requestUpdate();
    }
    function operationLabel(){
        if(busy){if(requestAction.equals("native")||requestAction.equals("nativePilot")){return "Hentar Garmin-økt…";}if(requestAction.equals("probe")){return "Testar nettet…";}return requestAction.equals("plans")?"Hentar økter…":requestAction.equals("save")?"Sender resultat…":requestAction.equals("status")?"Sjekkar kontakt…":"Vent på GG…";}
        if(status.equals("GG plan lagra")){return plans.size().toString()+" økter henta";}
        if(status.equals("GG fleire økter")){return plans.size().toString()+" henta · fleire finst";}
        if(status.equals("GG LAGRA")){return "Resultat stadfesta";}
        return status;
    }
    function libraryNotice(){
        if(status.equals("GG plan lagra")||status.equals("GG fleire økter")){return "";}
        return status;
    }
    function openFavorites(){
        if(busy){return;}
        if(favorites.size()==0){status="Ingen favorittar";Ui.requestUpdate();return;}
        loadPageFiltered(0,true);
    }
    function assignedIndex(){
        for(var i=0;i<plans.size();i+=1){if(plans[i]["kind"].equals("assigned")){return i;}}
        return -1;
    }
    function recommendedIndex(){
        var best=0;var score=-1;var today=day();
        for(var i=0;i<plans.size();i+=1){
            var p=plans[i];var kind=p["kind"];var rank=0;
            if(kind.equals("daily")){rank=cachedDay!=null&&cachedDay.equals(today)?4:0;}
            else if(kind.equals("assigned")){rank=3;}
            else if(kind.equals("upcoming")){rank=2;}
            else{rank=1;}
            if(p["sent"]==true){rank=5;}
            if(rank>score){score=rank;best=i;}
        }
        return best;
    }
    function homeDailyUnavailable(){
        if(token==null||authDenied||showingFavorites||pageOffset!=0||cachedDay==null||!cachedDay.equals(day())||!(dailyUnavailable instanceof L.String)){return false;}
        for(var i=0;i<plans.size();i+=1){if(plans[i]["sent"]==true||plans[i]["kind"].equals("daily")){return false;}}
        return true;
    }
    function homeTitle(){
        if(homeDailyUnavailable()){return dailyUnavailable;}
        if(plans.size()==0){return !validUrl()||token==null?"Kople til GG":"Hent økter";}
        return plans[recommendedIndex()]["title"];
    }
    function homeSubtitle(){
        if(homeDailyUnavailable()){return "DAGENS WOD · IKKJE STØTTA";}
        if(plans.size()==0){return token==null||!validUrl()?"GARASJEGYM":"INGEN LAGRA WOD";}
        var p=plans[recommendedIndex()];if(p["sent"]==true){return "SENDT FRÅ GG";}if(p["kind"].equals("daily")){return cachedDay!=null&&cachedDay.equals(day())?"DAGENS WOD · LAGRA":"ELDRE DAGS-WOD";}
        if(p["kind"].equals("assigned")){return "TILDELT · LAGRA";}
        return p["kind"].equals("upcoming")?"KOMANDE · LAGRA":"WOD-BIBLIOTEK · LAGRA";
    }
    function count(){return plans.size();}
    function planAt(i){return i>=0&&i<plans.size()?plans[i]:null;}
    function validUrl(){return endpoint.length()>8&&endpoint.substring(0,8).equals("https://")&&endpoint.find("?")==null&&endpoint.find("#")==null&&endpoint.find("@")==null;}
    function day(){
        var d=Calendar.info(Time.now(),Time.FORMAT_SHORT);
        return d.year.format("%04d")+"-"+d.month.format("%02d")+"-"+d.day.format("%02d");
    }
    // Read-only DUALWERK pilot. No remote action handler in this build.
    var dualPending=null;var dualAccepted=0;var dualAttempt=null;var dualBlocked=false;var dualLast=-10000;var dualClosing=null;var dualCloseBlocked=false;var dualFailures=0;var dualMarkerReady=false;var dualLastPhase=null;var dualLastRounds=-1;var dualLastSets=-1;
    var dualControl=false;var dualAcceptedSnapshot=null;var dualRemote=null;var dualRemoteAck=null;var dualRemoteSent=0;
    function dualBegin(id){
        // Never overwrite an unresolved pilot session in the same app run.
        if(dualPending!=null||dualAttempt!=null||token==null||deviceId==null||authDenied||!validUrl()){return false;}
        dualControl=false;try{dualControl=App.Properties.getValue("dualwerkControlPilot")==true;}catch(e){}
        dualAcceptedSnapshot=null;dualRemote=null;dualRemoteAck=null;
        dualAttempt=id;dualLastPhase=null;dualLastRounds=-1;dualLastSets=-1;dualAccepted=0;dualBlocked=false;dualCloseBlocked=false;dualFailures=0;dualMarkerReady=false;dualLast=Sys.getTimer()-10000;return true;
    }
    function dualEnabled(){try{return App.Properties.getValue("dualwerkPilot")==true;}catch(e){return false;}}
    // One durable interrupted-display marker BEFORE the first publish.
    // A reboot closes only the mirror, never infers a finished Garmin activity.
    // Subsequent heartbeats do not write flash.
    function dualMarkInitial(body){
        if(dualMarkerReady){return true;}
        try{
            var snap=body["snapshot"] as L.Dictionary;
            var ending={"seq"=>1,"revision"=>1,"capturedAtEpoch"=>snap["capturedAtEpoch"],"state"=>"interrupted","partIndex"=>snap["partIndex"],"phaseKey"=>snap["phaseKey"],"elapsedMs"=>snap["elapsedMs"],"displaySeconds"=>snap["displaySeconds"],"direction"=>"hold","rounds"=>snap["rounds"],"sets"=>snap["sets"],"pulse"=>null,"allowed"=>[]};
            var marker={"attemptId"=>body["attemptId"],"planId"=>body["planId"],"snapshot"=>ending};
            App.Storage.setValue("hgDualClose1",{"url"=>endpoint,"deviceId"=>deviceId,"body"=>marker});
            dualMarkerReady=true;return true;
        }catch(e){return false;}
    }
    function dualClose(body){
        if(body==null||dualAttempt==null||!dualAttempt.equals(body["attemptId"])){return false;}
        dualRemote=null;dualRemoteAck=null;dualClosing=body;dualFailures=0;dualCloseBlocked=false;
        try{App.Storage.setValue("hgDualClose1",{"url"=>endpoint,"deviceId"=>deviceId,"body"=>body});return true;}catch(e){return false;}
    }
    function dualRestoreClose(){
        if(token==null||deviceId==null){return;}
        try{
            var r=App.Storage.getValue("hgDualClose1");
            if(r instanceof L.Dictionary&&r["url"].equals(endpoint)&&r["deviceId"].equals(deviceId)&&r["body"] instanceof L.Dictionary){
                var b=r["body"] as L.Dictionary;var snap=b["snapshot"];
                if(b["attemptId"] instanceof L.String&&b["planId"] instanceof L.String&&snap instanceof L.Dictionary&&(snap["state"].equals("saved")||snap["state"].equals("discarded")||snap["state"].equals("interrupted"))){
                    dualAttempt=b["attemptId"];dualClosing=b;dualAccepted=0;dualLast=Sys.getTimer()-10000;
                }
            }
        }catch(e){}
    }
    function dualRecoverClose(){
        if(dualClosing==null||dualCloseBlocked||busy||token==null||authDenied||!validUrl()||tickDelta(Sys.getTimer(),dualLast)<5000*(1+dualFailures)){return;}
        // Any in-flight heartbeat has finished; close is authoritative over the mirror.
        // It is safe even when the initial request never reached the relay.
        dualPending=null;dualLast=Sys.getTimer();
        var headers={"Content-Type"=>C.REQUEST_CONTENT_TYPE_JSON,"Accept"=>"application/json","Authorization"=>"Bearer "+token};
        busy=true;requestAction="dualClose";
        try{C.makeWebRequest(endpoint,{"action"=>"dualClose","body"=>dualClosing},{:method=>C.HTTP_REQUEST_METHOD_POST,:headers=>headers,:responseType=>C.HTTP_RESPONSE_CONTENT_TYPE_JSON},method(:dualCloseDone));}catch(e){busy=false;dualFailures=minValue(11,dualFailures+1);}
    }
    function dualCloseDone(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void{
        busy=false;
        try{
            if(code==200&&data instanceof L.Dictionary&&dualClosing!=null&&data["closed"]==true&&data["deviceId"].equals(deviceId)&&data["attemptId"].equals(dualAttempt)&&data["planId"].equals(dualClosing["planId"])){
                App.Storage.deleteValue("hgDualClose1");dualClosing=null;dualAttempt=null;dualPending=null;dualFailures=0;dualMarkerReady=false;return;
            }
        }catch(e){}
        if(code==400||code==401||code==403||code==409){dualCloseBlocked=true;}
        else{dualFailures=minValue(11,dualFailures+1);}
    }
    function dualPublish(body){
        if(dualBlocked||dualClosing!=null||dualAttempt==null||token==null||authDenied||!validUrl()||busy){return;}
        if(dualRemote!=null||dualRemoteAck!=null){return;}
        var gap=5000;
        if(dualFailures==0&&body!=null){
            var snap=body["snapshot"];
            gap=snap["state"].equals("running")||dualControl==true?2000:5000;
            if(dualPending==null&&(dualLastPhase==null||!snap["phaseKey"].equals(dualLastPhase)||snap["rounds"]!=dualLastRounds||snap["sets"]!=dualLastSets)){gap=0;}
        }else if(dualFailures>0){gap=5000*(1+dualFailures);}
        if(tickDelta(Sys.getTimer(),dualLast)<gap){return;}
        if(dualPending==null){
            if(body==null||!dualAttempt.equals(body["attemptId"])){return;}
            if(!dualMarkInitial(body)){dualLast=Sys.getTimer();dualFailures=minValue(11,dualFailures+1);return;}
            dualPending=body;
        }
        dualLast=Sys.getTimer();
        var headers={"Content-Type"=>C.REQUEST_CONTENT_TYPE_JSON,"Accept"=>"application/json","Authorization"=>"Bearer "+token};
        busy=true;requestAction="dualPublish";
        try{C.makeWebRequest(endpoint,{"action"=>"dualPublish","body"=>dualPending},{:method=>C.HTTP_REQUEST_METHOD_POST,:headers=>headers,:responseType=>C.HTTP_RESPONSE_CONTENT_TYPE_JSON},method(:dualDone));}
        catch(e){busy=false;dualFailures=minValue(11,dualFailures+1);}
    }
    function dualDone(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void{
        busy=false;
        try{
            if(code==200&&data instanceof L.Dictionary&&dualPending!=null){
                var r=data["session"];var sent=dualPending["snapshot"];
                if(r!=null&&r["deviceId"].equals(deviceId)&&r["attemptId"].equals(dualAttempt)&&r["planId"].equals(dualPending["planId"])&&r["snapshot"]["seq"]==sent["seq"]){
                    dualAccepted=sent["seq"];dualAcceptedSnapshot=sent;dualLastPhase=sent["phaseKey"];dualLastRounds=sent["rounds"];dualLastSets=sent["sets"];dualFailures=0;
                    if(dualControl==true&&dualClosing==null&&r["delivery"] instanceof L.Dictionary){dualRemote=r["delivery"];dualRemoteSent=dualLast;}
                    var state=sent["state"];
                    dualPending=null;
                    if(state.equals("saved")||state.equals("discarded")||state.equals("interrupted")){dualAttempt=null;}
                    return;
                }
            }
        }catch(e){}
        // A definite stale-initial rejection means no initial row was accepted.
        // Only then may the watch capture a new seq=1, never after ambiguous response loss.
        if(code==409&&dualAccepted==0&&data instanceof L.Dictionary&&data["error"] instanceof L.String&&data["error"].equals("Initial snapshot stale")){
            dualPending=null;dualFailures=0;return;
        }
        // Do not disrupt local recording or the established bridge on a pilot error.
        if(code==400||code==401||code==403||code==409){dualBlocked=true;dualPending=null;}
        else{dualFailures=minValue(11,dualFailures+1);}
    }
    // Only exact, short-lived, same-phase pause/resume requests. No automatic replay.
    function dualSendAck(){
        if(dualRemoteAck==null||busy||dualClosing!=null||token==null||authDenied){return;}
        if(dualFailures>0&&tickDelta(Sys.getTimer(),dualLast)<2000*(1+dualFailures)){return;}
        dualLast=Sys.getTimer();
        var headers={"Content-Type"=>C.REQUEST_CONTENT_TYPE_JSON,"Accept"=>"application/json","Authorization"=>"Bearer "+token};
        busy=true;requestAction="dualAck";
        try{C.makeWebRequest(endpoint,{"action"=>"dualAck","body"=>dualRemoteAck},{:method=>C.HTTP_REQUEST_METHOD_POST,:headers=>headers,:responseType=>C.HTTP_RESPONSE_CONTENT_TYPE_JSON},method(:dualAckDone));}
        catch(e){busy=false;dualFailures=minValue(11,dualFailures+1);}
    }
    function dualAckDone(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void{
        busy=false;
        try{
            if(code==200&&data instanceof L.Dictionary&&dualRemoteAck!=null){
                var r=data["session"];var ack=dualRemoteAck["snapshot"];
                if(r!=null&&r["deviceId"].equals(deviceId)&&r["attemptId"].equals(dualAttempt)&&r["planId"].equals(dualRemoteAck["planId"])&&r["snapshot"]["seq"]==ack["seq"]&&r["command"]!=null&&r["command"]["id"].equals(dualRemoteAck["commandId"])&&r["command"]["status"].equals(dualRemoteAck["outcome"])){
                    dualAccepted=ack["seq"];dualAcceptedSnapshot=ack;dualLastPhase=ack["phaseKey"];dualLastRounds=ack["rounds"];dualLastSets=ack["sets"];dualRemoteAck=null;dualFailures=0;return;
                }
            }
        }catch(e){}
        // Ambiguous receipt: never execute again. Keep local recording safe.
        if(code==400||code==401||code==403||code==409){dualRemoteAck=null;dualBlocked=true;}
        else{dualFailures=minValue(11,dualFailures+1);}
    }
    function request(action,body,callback){
        if(busy||!validUrl()){return false;}
        // The network callback is authoritative; some devices report a false transport hint.
        var headers={"Content-Type"=>C.REQUEST_CONTENT_TYPE_JSON,"Accept"=>"application/json"};
        if(token!=null){headers["Authorization"]="Bearer "+token;}
        busy=true;requestAction=action;status=action.equals("plans")?"Hentar økter":action.equals("save")?"Sender resultat":action.equals("status")?"Sjekkar kontakt":"GG arbeider";Ui.requestUpdate();
        try{
            C.makeWebRequest(endpoint,{"action"=>action,"body"=>body},{:method=>C.HTTP_REQUEST_METHOD_POST,:headers=>headers,:responseType=>C.HTTP_RESPONSE_CONTENT_TYPE_JSON},callback);
            return true;
        }catch(e){busy=false;status="GG NETTFEIL";Ui.requestUpdate();return false;}
    }
    // Sideloaded settings may be missing or malformed. Keep defaults safe.
    function safeProperty(key,fallback){
        try{var value=App.Properties.getValue(key);return value==null?fallback:value;}catch(e){return fallback;}
    }
    function toggleMirror(){
        if(busy){return;}
        try{App.Properties.setValue("dualwerkPilot",!dualEnabled());status=dualEnabled()?"Mobilvising på":"Mobilvising av";}catch(e){status="Val ikkje lagra";}
        Ui.requestUpdate();
    }
    function selectedLevel(){
        var level=safeProperty("wodLevel","rx");
        if(level instanceof L.String&&(level.equals("rx")||level.equals("scaled")||level.equals("foundation"))){return level;}
        return "rx";
    }
    function selectedVariant(){
        var value=safeProperty("doseVariant","common");
        if(value instanceof L.String&&(value.equals("common")||value.equals("men")||value.equals("women"))){return value;}
        return "common";
    }
    function levelLabel(level){
        if(level==null){return "Nivå ukjend";}
        return level.equals("rx")?"RX":level.equals("scaled")?"Scaled":level.equals("foundation")?"Foundation":"Nivå ukjend";
    }
    function cacheLabel(){
        var age=Time.now().value()-fetchedAt;
        return fetchedAt>0&&age>=0&&age<=300?"Nyhenta":"Lagra";
    }
    function cycleLevel(){
        if(busy){return;}
        var level=selectedLevel();
        var next=level.equals("rx")?"scaled":level.equals("scaled")?"foundation":"rx";
        try{App.Properties.setValue("wodLevel",next);status="Vald "+levelLabel(next);if(token!=null&&validUrl()){refreshPlans();}}
        catch(e){status="Nivå ikkje lagra";}
        Ui.requestUpdate();
    }
    function shouldRefresh(){
        if(token==null){return false;}
        var elapsed=Time.now().value()-lastRefresh;
        // Refresh a previous day promptly, with bounded retries if the network is unavailable.
        var today=day();
        var staleDay=cachedDay!=null&&!cachedDay.equals(today);
        var firstForDay=requestedDay==null||!requestedDay.equals(today);
        return elapsed>=300||(staleDay&&firstForDay&&elapsed>=30);
    }
    function refreshPlans(){loadPage(0);}
    function nextPage(){if(nextOffset!=null&&nextOffset>pageOffset){if(catalogueRevision==null||cachedDay==null||!cachedDay.equals(day())){loadPage(0);}else{loadPage(nextOffset);}}}
    function loadPage(offset){loadPageFiltered(offset,showingFavorites);}
    function loadPageFiltered(offset,onlyFavorites){
        if(busy){return;}
        // URL is pinned at launch. Changing it requires restarting the app; old tokens are not sent to new hosts.
        if(!validUrl()){status="GG adresse manglar";Ui.requestUpdate();return;}
        if(token==null&&authStorageFault){
            if(!restoreAuthStorage()){Ui.requestUpdate();return;}
            if(token!=null){loadFavorites();dualRestoreClose();}else{restoreChallenge();}
        }
        if(token==null){
            var code=safeProperty("pairCode","");
            if(code==null||!(code instanceof L.String)||code.length()!=43){beginChallenge();return;}
            request("pair",{"code"=>code},method(:paired));return;
        }
        requestedLevel=selectedLevel();requestedVariant=selectedVariant();
        if(offset>0&&(cachedLevel==null||!cachedLevel.equals(requestedLevel)||cachedVariant==null||!cachedVariant.equals(requestedVariant))){offset=0;}
        requestedDay=day();requestedOffset=offset;requestedFavorites=onlyFavorites;lastRefresh=Time.now().value();request("plans",{"day"=>requestedDay,"level"=>requestedLevel,"variant"=>requestedVariant,"offset"=>offset,"revision"=>offset>0?catalogueRevision:null,"favorites"=>onlyFavorites?favorites:null,"inbox"=>!onlyFavorites,"physicalId"=>physicalIdentity(),"sharedBuyInV1"=>true},method(:receivedPlans));
    }
    function paired(code,data){
        busy=false;
        if(code!=200||!(data instanceof L.Dictionary)){status="Paring feil "+code.toString();Ui.requestUpdate();return;}
        var response=data as L.Dictionary;
        if(!(response["token"] instanceof L.String)||!(response["deviceId"] instanceof L.String)){status="GG svarfeil";Ui.requestUpdate();return;}
        try{
            App.Storage.setValue("hgBridgeAuth",{"url"=>endpoint,"token"=>response["token"],"deviceId"=>response["deviceId"]});
            token=response["token"];deviceId=response["deviceId"];saveGate=null;saveGateAt=0;readSaveGate(response);plans=[];dailyUnavailable=null;showingFavorites=false;catalogueRevision=null;loadFavorites();
            try{App.Properties.setValue("pairCode","");}catch(ignore){}
            refreshPlans();
        }catch(e){status="GG PARING LAGRING";}
        Ui.requestUpdate();
    }
    function receivedPlans(code,data){
        busy=false;
        if(code==409){nextOffset=null;morePlans=false;status="Bibliotek endra – oppdater";Ui.requestUpdate();return;}
        if(code!=200||!(data instanceof L.Dictionary)){authAt=0;authDenied=code==401||code==403;status=authDenied?"GG tilgang utløpt":"GG feil "+code.toString();Ui.requestUpdate();return;}
        var response=data as L.Dictionary;var list=response["plans"];
        if(!(list instanceof L.Array)||list.size()>4){authAt=0;status="GG UGYLDIG PLAN";Ui.requestUpdate();return;}
        // Shape validation before persistence. The server validates semantics.
        try{
            var seen={};
            for(var i=0;i<list.size();i+=1){
                var p=list[i] as L.Dictionary;
                if(p["version"]!=1||!(p["planId"] instanceof L.String)||!(p["title"] instanceof L.String)||!(p["kind"] instanceof L.String)||!(p["parts"] instanceof L.Array)||p["parts"].size()<1||p["parts"].size()>8||seen[p["planId"]]!=null){authAt=0;status="GG UGYLDIG PLAN";Ui.requestUpdate();return;}
                if(!(p["level"] instanceof L.String)||!p["level"].equals(requestedLevel)||!(p["variant"] instanceof L.String)||!p["variant"].equals(requestedVariant)){authAt=0;status="GG feil nivå";Ui.requestUpdate();return;}
                seen[p["planId"]]=true;
                for(var j=0;j<p["parts"].size();j+=1){
                    var b=p["parts"][j] as L.Dictionary;
                    if(!(b["items"] instanceof L.Array)||b["items"].size()<1||b["items"].size()>12){status="GG UGYLDIG PLAN";return;}
                }
            }
            var d=requestedDay==null?day():requestedDay;
            var next=response["nextOffset"];if(next!=null&&(!(next instanceof L.Number)||next<=requestedOffset)){status="GG ugyldig side";Ui.requestUpdate();return;}
            var rev=response["revision"];if(!(rev instanceof L.String)||rev.length()!=32){status="GG ugyldig side";Ui.requestUpdate();return;}
            if(requestedOffset>0&&catalogueRevision!=null&&!rev.equals(catalogueRevision)){nextOffset=null;morePlans=false;status="Bibliotek endra – oppdater";Ui.requestUpdate();return;}
            if(requestedOffset==0&&!requestedFavorites){
                dailyUnavailable=null;
                if(response["unsupported"] instanceof L.Array){
                    var rejected=response["unsupported"] as L.Array;
                    for(var u=0;u<rejected.size();u+=1){
                        var entry=rejected[u];
                        if(entry instanceof L.Dictionary&&entry["kind"] instanceof L.String&&entry["kind"].equals("daily")&&entry["title"] instanceof L.String){
                            var title=entry["title"] as L.String;
                            if(title.length()>0){dailyUnavailable=title.substring(0,minValue(48,title.length()));break;}
                        }
                    }
                }
                App.Storage.setValue("hgBridgePlans",{"deviceId"=>deviceId,"plans"=>list,"day"=>d,"nextOffset"=>next,"level"=>requestedLevel,"variant"=>requestedVariant,"revision"=>rev,"dailyUnavailable"=>dailyUnavailable});
            }
            authAt=Time.now().value();authDenied=false;fetchedAt=authAt;showingFavorites=requestedFavorites;catalogueRevision=rev;plans=list;cachedDay=d;cachedLevel=requestedLevel;cachedVariant=requestedVariant;pageOffset=requestedOffset;nextOffset=next;unavailable=response["unsupported"] instanceof L.Array?response["unsupported"].size():0;morePlans=next!=null;status=morePlans?"GG fleire økter":unavailable>0?"GG nokre WOD ikkje støtta":"GG plan lagra";if(pageOffset==0&&!showingFavorites){publishGlance();if(list.size()>0&&list[0]["sent"]==true&&list[0]["deliveryId"] instanceof L.String){request("received",{"deliveryId"=>list[0]["deliveryId"]},method(:deliveryReceived));}}
        }catch(e){authAt=0;status="GG PLANFEIL";}
        Ui.requestUpdate();
    }
    function deliveryReceived(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void {
        busy=false;
        status=code==200&&data instanceof L.Dictionary&&data["received"]==true?"GG økt motteken":"GG plan lagra";
        Ui.requestUpdate();
    }
    function resetGGHistory(){
        ggHistory=[];ggHistoryPos=0;ggHistoryOffset=0;ggHistoryMore=false;ggHistoryOlder=false;
    }
    function ggHistoryFailed(){
        return !ggHistoryStatus.equals("GG historikk")&&!ggHistoryStatus.equals("Ingen GG-økter")&&!ggHistoryStatus.equals("Hentar GG-logg");
    }
    function loadGGHistory(offset){queueGGHistory(offset,false);}
    function queueGGHistory(offset,previousRow){
        if(token==null){resetGGHistory();ggHistoryStatus="Kople til GG";ggHistoryWanted=null;Ui.requestUpdate();return;}
        ggHistoryOlder=previousRow;
        ggHistoryWanted=maxValue(0,minValue(10000,offset));ggHistoryStatus="Hentar GG-logg";historyTick();Ui.requestUpdate();
    }
    function historyTick(){
        if(ggHistoryWanted==null||busy||token==null){return;}
        ggHistoryRequested=ggHistoryWanted;ggHistoryWanted=null;
        if(!request("history",{"offset"=>ggHistoryRequested},method(:historyDone))){ggHistoryOlder=false;ggHistoryStatus="GG nettfeil";Ui.requestUpdate();}
    }
    function historyDone(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void {
        busy=false;
        if(code!=200||!(data instanceof L.Dictionary)||!(data["rows"] instanceof L.Array)||data["rows"].size()>12||data["offset"]!=ggHistoryRequested){
            if(code==401||code==403){resetGGHistory();authAt=0;authDenied=true;ggHistoryStatus="GG tilgang avvist";}
            else{ggHistoryStatus=code==200?"GG ugyldig logg":"GG nettfeil";}ggHistoryOlder=false;Ui.requestUpdate();return;
        }
        var rows=data["rows"];
        for(var i=0;i<rows.size();i+=1){
            var row=rows[i];
            if(!(row instanceof L.Dictionary)||!(row["title"] instanceof L.String)||!(row["date"] instanceof L.String)||!(row["format"] instanceof L.String)){ggHistoryStatus="GG ugyldig logg";ggHistoryOlder=false;Ui.requestUpdate();return;}
        }
        ggHistory=rows;ggHistoryOffset=ggHistoryRequested;ggHistoryMore=data["more"]==true;ggHistoryPos=ggHistoryOlder?maxValue(0,rows.size()-1):0;ggHistoryOlder=false;
        ggHistoryStatus=rows.size()>0?"GG historikk":"Ingen GG-økter";
        authAt=Time.now().value();authDenied=false;status="GG verifisert";Ui.requestUpdate();
    }
    function ggHistoryRow(){return ggHistoryPos>=0&&ggHistoryPos<ggHistory.size()?ggHistory[ggHistoryPos]:null;}
    function stepGGHistory(delta){
        if(ggHistoryWanted!=null||busy){return;}
        var next=ggHistoryPos+delta;
        if(next<0&&ggHistoryOffset>0){queueGGHistory(maxValue(0,ggHistoryOffset-12),true);}
        else if(next>=ggHistory.size()&&ggHistoryMore){loadGGHistory(ggHistoryOffset+12);}
        else{ggHistoryPos=maxValue(0,minValue(maxValue(0,ggHistory.size()-1),next));}
        Ui.requestUpdate();
    }
    function sendPendingManual(journal){
        if(busy){Ui.requestUpdate();return;}
        if(token==null||!validUrl()){status="Kople til GG først";Ui.requestUpdate();return;}
        if(journal.pendingCount()==0){status="Ingen resultat å senda";Ui.requestUpdate();return;}
        if(journal.pending(deviceId)==null){status="Ingen resultat for denne koplinga";Ui.requestUpdate();return;}
        if(authDenied||saveGate==null){status="Sjekkar GG tilgang";manualJournal=journal;if(!checkAuth()){manualJournal=null;}return;}
        if(saveGate==false){status="GG lagring er sperra";Ui.requestUpdate();return;}
        manualDrain=true;sendPending(journal);
    }
    function retryWait(){return minValue(300,30*maxValue(1,saveFailures));}
    function noteSaveFailure(){saveFailures=minValue(10,saveFailures+1);saveFailedAt=Time.now().value();manualDrain=false;}
    function sendPending(journal){
        if(busy||token==null||authDenied||!validUrl()){return;}
        var row=journal.pending(deviceId);
        if(row==null){manualDrain=false;return;}
        var age=Time.now().value()-saveFailedAt;
        if(!manualDrain&&saveFailures>0&&age>=0&&age<retryWait()){return;}
        // A pilot never retries writes while saving is disabled. Recheck the server
        // gate periodically; no pending local result is acknowledged or deleted.
        if(saveGate==false){var gateAge=Time.now().value()-saveGateAt;if(gateAge<0||gateAge>=300){checkAuth();}return;}
        if(saveGate==null){checkAuth();return;}
        pendingJournal=journal;pendingId=row["id"];
        if(!request("save",row["programResult"],method(:saved))){pendingJournal=null;pendingId=null;noteSaveFailure();}
    }
    function saved(code,data){
        busy=false;var acknowledged=false;var queue=pendingJournal;
        if(code==200&&data instanceof L.Dictionary){
            var r=data as L.Dictionary;
            if(r["attemptId"] instanceof L.String&&pendingId instanceof L.String&&r["attemptId"].equals(pendingId)&&r["logId"] instanceof L.String&&r["logId"].length()>0&&pendingJournal!=null&&pendingJournal.ack(pendingId,r["logId"],deviceId)){authAt=Time.now().value();authDenied=false;status="GG LAGRA";acknowledged=true;saveFailures=0;saveFailedAt=0;}
            else{status="GG SVARFEIL";noteSaveFailure();}
        }else{authAt=0;authDenied=code==401||code==403;status=authDenied?"GG tilgang avvist":code==409?"Resultatkonflikt – lokalt lagra":code==422?"Resultat avvist – lokalt lagra":"GG ventar på nett";if(code==503){saveGate=null;saveGateAt=0;}noteSaveFailure();}
        pendingJournal=null;pendingId=null;
        // A manual Send action drains only acknowledged, owner-matching entries. Stop on any ambiguous receipt.
        if(acknowledged&&manualDrain&&queue!=null&&saveGate==true&&queue.pending(deviceId)!=null){sendPending(queue);return;}
        manualDrain=false;Ui.requestUpdate();
    }
}
