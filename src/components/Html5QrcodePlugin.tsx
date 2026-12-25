import { Html5QrcodeScanner, type Html5QrcodeResult } from 'html5-qrcode';
import React, { useEffect, useRef } from 'react';

const qrcodeRegionId = "html5qr-code-full-region";

interface Html5QrcodePluginProps {
  fps?: number;
  qrbox?: number;
  aspectRatio?: number;
  disableFlip?: boolean;
  verbose?: boolean;
  qrCodeSuccessCallback: (decodedText: string, decodedResult: Html5QrcodeResult) => void;
  qrCodeErrorCallback?: (errorMessage: string) => void;
}

export const Html5QrcodePlugin: React.FC<Html5QrcodePluginProps> = (props) => {
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const callbacks=useRef({success:props.qrCodeSuccessCallback,error:props.qrCodeErrorCallback});
  useEffect(()=>{callbacks.current={success:props.qrCodeSuccessCallback,error:props.qrCodeErrorCallback};},[props.qrCodeSuccessCallback,props.qrCodeErrorCallback]);

  useEffect(() => {
    // when component mounts
    const config: ConstructorParameters<typeof Html5QrcodeScanner>[1] = {fps: props.fps || 10};
    if (props.fps) {
        config.fps = props.fps;
    }
    if (props.qrbox) {
        config.qrbox = props.qrbox;
    }
    if (props.aspectRatio) {
        config.aspectRatio = props.aspectRatio;
    }
    if (props.disableFlip !== undefined) {
        config.disableFlip = props.disableFlip;
    }
    config.videoConstraints = { facingMode: "environment" };

    const scanner=new Html5QrcodeScanner(qrcodeRegionId, config, props.verbose === true);
    scannerRef.current=scanner;let active=true;
    scanner.render((text,result)=>{if(active)callbacks.current.success(text,result);},error=>{if(active)callbacks.current.error?.(error);});

    // cleanup function when component will unmount
    return () => {
        active=false;
        if(scannerRef.current===scanner)scannerRef.current=null;
        void scanner.clear().catch(()=>{console.warn("Could not finish camera cleanup.");});
    };
  }, []);

  return (
    <div id={qrcodeRegionId} className="w-full" />
  );
};
