package no.garasjegym.probe;

import android.bluetooth.*;
import android.os.*;
import java.io.*;
import java.util.UUID;

/** Secure RFCOMM, restricted to the selected bonded peer. */
final class Link {
 static final UUID SERVICE=UUID.fromString("46bfb8dc-627f-47eb-b035-b292010d72e4");
 final boolean tablet;
 final BluetoothAdapter adapter;
 final BluetoothDevice peer;
 final MainActivity owner;
 final Handler ui=new Handler(Looper.getMainLooper());
 volatile boolean stopped,connected;
 volatile BluetoothServerSocket server;
 volatile BluetoothSocket socket;
 volatile String state="Startar …";
 volatile Wire wire=new Wire();
 volatile long beat;
 Thread worker;
 Link(MainActivity a,boolean t,BluetoothAdapter b,BluetoothDevice p){
  owner=a;tablet=t;adapter=b;peer=p;
 }
 void start(){worker=new Thread(this::loop,"GG-Bluetooth");worker.start();}
 static void close(Closeable c){try{if(c!=null)c.close();}catch(Exception ignored){}}
 void stop(){
  stopped=true;connected=false;
  if(worker!=null)worker.interrupt();
  close(server);close(socket);
 }
 void check(){
  if(connected&&Wire.now()-beat>4500){connected=false;close(socket);}
 }
 void loop(){
  while(!stopped){
   Wire session=new Wire();wire=session;
   try{
    if(peer.getBondState()!=BluetoothDevice.BOND_BONDED){state="Par einingane i Android først";return;}
    if(tablet){
     server=adapter.listenUsingRfcommWithServiceRecord("GG Leitstand",SERVICE);
     if(stopped)return;
     state="Vent på telefonen";
     socket=server.accept();
     close(server);server=null;
     if(!peer.equals(socket.getRemoteDevice()))continue;
    }else{
     state="Koplar til nettbrettet …";
     socket=peer.createRfcommSocketToServiceRecord(SERVICE);
     if(stopped)return;
     socket.connect();
    }
    if(stopped)return;
    DataInputStream in=new DataInputStream(socket.getInputStream());
    DataOutputStream out=new DataOutputStream(socket.getOutputStream());
    beat=Wire.now();connected=true;state="Tilkopla";
    while(!stopped&&connected){
     session.frame(tablet,in,out,(p,k)->{
      long stamp=Wire.now();
      ui.post(()->{
       if(stopped||!connected||wire!=session||owner.link!=this)return;
       if(!owner.activeLink()||Wire.now()-stamp>700){
        if(tablet)session.result=2;
        return;
       }
       if(tablet)owner.remoteCommand(k,session);
       else owner.report(p,k);
      });
     });
     beat=Wire.now();
     if(tablet)Thread.sleep(160);
    }
   }catch(SecurityException e){state="Gje tilgang til einingar i nærleiken";return;}
   catch(Exception e){state="Ingen kontakt · prøver igjen";}
   finally{connected=false;close(socket);close(server);socket=null;server=null;}
   if(!stopped)try{Thread.sleep(2500);}catch(InterruptedException e){return;}
  }
 }
}
