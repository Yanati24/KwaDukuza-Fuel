import { useState, useEffect, useRef } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Fuel, ScanLine, Check, Camera, Calculator, Loader2, X, Upload, Receipt } from 'lucide-react';

const FillFuel = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const discFileInputRef = useRef<HTMLInputElement>(null);
  const receiptFileInputRef = useRef<HTMLInputElement>(null);
  
  const [registration, setRegistration] = useState('');
  const [litres, setLitres] = useState('');
  const [meterBefore, setMeterBefore] = useState('');
  const [meterAfter, setMeterAfter] = useState('');
  const [discVerified, setDiscVerified] = useState(false);
  const [meterVerified, setMeterVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [vehicleFound, setVehicleFound] = useState<any>(null);
  
  // Camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMode, setCameraMode] = useState<'disc' | 'receipt'>('disc');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [processingOCR, setProcessingOCR] = useState(false);
  const [processingReceipt, setProcessingReceipt] = useState(false);

  // Dynamic pricing from database
  const [pricePerLitre, setPricePerLitre] = useState<number>(0);
  const [rebatePerLitre, setRebatePerLitre] = useState<number>(1.0);
  const [loadingPricing, setLoadingPricing] = useState(true);

  // Fetch current FIFO cost and rebate settings
  useEffect(() => {
    const fetchPricing = async () => {
      try {
        // Get current fuel cost using FIFO
        const { data: costData } = await supabase.rpc('get_current_fuel_cost');
        if (costData) setPricePerLitre(Number(costData));
        
        // Get current rebate setting
        const { data: rebateData } = await supabase
          .from('rebate_settings')
          .select('rebate_per_litre')
          .lte('effective_from', new Date().toISOString())
          .order('effective_from', { ascending: false })
          .limit(1)
          .maybeSingle();
        
        if (rebateData) setRebatePerLitre(Number(rebateData.rebate_per_litre));
      } catch (error) {
        console.error('Error fetching pricing:', error);
      } finally {
        setLoadingPricing(false);
      }
    };
    fetchPricing();
  }, []);

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  const totalAmount = Number(litres) * pricePerLitre;
  const rebateAmount = Number(litres) * rebatePerLitre;

  const startCamera = async (mode: 'disc' | 'receipt' = 'disc') => {
    try {
      console.log(`Attempting to start camera for ${mode}...`);

      setVideoReady(false);
      setCameraMode(mode);

      // Check if mediaDevices is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast({
          title: "Camera not supported",
          description: "Your browser or device doesn't support camera access.",
          variant: "destructive",
        });
        return;
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });

      console.log('Camera stream obtained:', mediaStream);

      setStream(mediaStream);
      setCameraActive(true);

      toast({
        title: "Camera active",
        description: mode === 'disc' ? "Position the disc in the frame and tap Capture" : "Position the receipt in the frame and tap Capture",
      });
    } catch (error: any) {
      console.error('Camera error:', error);

      let message = "Please enable camera access";
      if (error.name === 'NotAllowedError') {
        message = "Camera access was denied. Please allow camera access in your browser settings.";
      } else if (error.name === 'NotFoundError') {
        message = "No camera found on this device.";
      } else if (error.name === 'NotReadableError') {
        message = "Camera is being used by another application.";
      } else if (error.name === 'SecurityError') {
        message = "Camera access is blocked. Please use HTTPS or open in a new tab.";
      }

      toast({
        title: "Camera access failed",
        description: message,
        variant: "destructive",
      });
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    setCameraActive(false);
    setStream(null);
    setVideoReady(false);
  };

  useEffect(() => {
    if (!cameraActive) {
      setVideoReady(false);
      return;
    }

    if (!stream || !videoRef.current) return;

    const video = videoRef.current;
    video.srcObject = stream;

    const onReady = () => {
      const ok = video.videoWidth > 0 && video.videoHeight > 0;
      setVideoReady(ok);
    };

    video.addEventListener('loadedmetadata', onReady);
    video.addEventListener('canplay', onReady);

    // Attempt playback (some browsers require this even with autoplay)
    video.play().catch((e) => console.warn('Video play failed:', e));

    // Try immediately too
    onReady();

    return () => {
      video.removeEventListener('loadedmetadata', onReady);
      video.removeEventListener('canplay', onReady);
    };
  }, [cameraActive, stream]);

  const waitForVideoReady = (video: HTMLVideoElement, timeoutMs = 2000) => {
    return new Promise<boolean>((resolve) => {
      if (video.videoWidth > 0 && video.videoHeight > 0) return resolve(true);

      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        video.removeEventListener('loadedmetadata', onReady);
        video.removeEventListener('canplay', onReady);
        resolve(ok);
      };

      const onReady = () => {
        const ok = video.videoWidth > 0 && video.videoHeight > 0;
        finish(ok);
      };

      video.addEventListener('loadedmetadata', onReady);
      video.addEventListener('canplay', onReady);

      window.setTimeout(() => {
        const ok = video.videoWidth > 0 && video.videoHeight > 0;
        finish(ok);
      }, timeoutMs);
    });
  };

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

  const processDiscBase64 = async (base64Data: string) => {
    setProcessingOCR(true);

    try {
      const { data, error } = await supabase.functions.invoke('ocr-meter-reading', {
        body: { imageBase64: base64Data, type: 'disc' },
      });

      if (error) throw error;

      const regRaw = (data?.registration_number as string | undefined)?.trim();
      const discRaw = (data?.disc_number as string | undefined)?.trim();

      const reg = regRaw ? regRaw.toUpperCase() : '';
      const disc = discRaw ? discRaw.toUpperCase() : '';

      if (!reg && !disc) {
        toast({
          title: "Could not read disc",
          description: "Try again with better lighting or a clearer photo.",
          variant: "destructive",
        });
        return;
      }

      setDiscVerified(true);

      toast({
        title: "Disc scanned",
        description: reg ? `Register no: ${reg}` : `Licence no: ${disc}`,
      });

      // Prefer looking up by register number; fall back to licence/disc number
      let vehicleData: any = null;

      if (reg) {
        const { data: byReg } = await supabase
          .from('vehicles')
          .select(`*, taxi_owners (owner_name, contact_number)`)
          .eq('registration_number', reg)
          .maybeSingle();
        vehicleData = byReg;
      }

      if (!vehicleData && disc) {
        const { data: byDisc } = await supabase
          .from('vehicles')
          .select(`*, taxi_owners (owner_name, contact_number)`)
          .eq('disc_number', disc)
          .maybeSingle();
        vehicleData = byDisc;
      }

      if (vehicleData) {
        setVehicleFound(vehicleData);
        setRegistration(String(vehicleData.registration_number || reg).toUpperCase());
        toast({
          title: "Vehicle found",
          description: `${vehicleData.make || 'Vehicle'} owned by ${vehicleData.taxi_owners?.owner_name}`,
        });
      } else {
        // Keep whatever identifier we managed to read
        if (reg) setRegistration(reg);
        setVehicleFound(null);
        toast({
          title: "Vehicle not in system",
          description: "No vehicle matched the scanned register/licence number.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      console.error('OCR error:', err);
      toast({
        title: "Scan failed",
        description: err?.message || "Please try again",
        variant: "destructive",
      });
    } finally {
      setProcessingOCR(false);
    }
  };

  const openDiscFilePicker = () => discFileInputRef.current?.click();

  const handleDiscFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // allow selecting the same file twice
    e.target.value = '';

    if (!file) return;

    // stop live camera if running
    if (cameraActive) stopCamera();

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const base64 = dataUrl.split(',')[1];
      if (!base64 || base64.length < 100) {
        toast({
          title: "Invalid image",
          description: "Please choose a clearer photo of the disc",
          variant: "destructive",
        });
        return;
      }
      await processDiscBase64(base64);
    } catch (readErr: any) {
      console.error('Disc file read error:', readErr);
      toast({
        title: "Could not read file",
        description: readErr?.message || "Please try another photo",
        variant: "destructive",
      });
    }
  };

  const captureAndProcessDisc = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    // Wait for camera stream to be ready (videoWidth/videoHeight populated)
    if (video.videoWidth === 0 || video.videoHeight === 0) {
      const ok = await waitForVideoReady(video);
      if (!ok) {
        toast({
          title: "Camera not ready",
          description: "Use Upload Disc Photo instead (more reliable on some devices)",
          variant: "destructive",
        });
        return;
      }
    }

    // Set canvas size to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Draw current video frame to canvas
    ctx.drawImage(video, 0, 0);
    
    // Convert to base64 - extract only the base64 data without the data URL prefix
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    
    // Validate the data URL
    if (!dataUrl || dataUrl === 'data:,' || dataUrl.length < 100) {
      toast({
        title: "Failed to capture image",
        description: "Please try again",
        variant: "destructive",
      });
      return;
    }
    
    // Extract base64 data (remove data:image/jpeg;base64, prefix)
    const base64Data = dataUrl.split(',')[1];

    stopCamera();
    await processDiscBase64(base64Data);
  };

  // Process receipt image via OCR
  const processReceiptBase64 = async (base64Data: string) => {
    setProcessingReceipt(true);

    try {
      const { data, error } = await supabase.functions.invoke('ocr-meter-reading', {
        body: { imageBase64: base64Data, type: 'receipt' },
      });

      if (error) throw error;

      // Extract receipt data
      const extractedLitres = data?.litres;
      const extractedDate = data?.date;
      const extractedAmount = data?.total_amount;

      if (extractedLitres) {
        setLitres(String(extractedLitres));
        toast({
          title: "Receipt scanned",
          description: `Extracted: ${extractedLitres}L${extractedAmount ? `, R${extractedAmount}` : ''}`,
        });
      } else {
        toast({
          title: "Could not read receipt",
          description: "Try again with better lighting or enter details manually.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      console.error('Receipt OCR error:', err);
      toast({
        title: "Scan failed",
        description: err?.message || "Please try again",
        variant: "destructive",
      });
    } finally {
      setProcessingReceipt(false);
    }
  };

  const captureAndProcessReceipt = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    if (video.videoWidth === 0 || video.videoHeight === 0) {
      const ok = await waitForVideoReady(video);
      if (!ok) {
        toast({
          title: "Camera not ready",
          description: "Use Upload Receipt instead",
          variant: "destructive",
        });
        return;
      }
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    
    if (!dataUrl || dataUrl === 'data:,' || dataUrl.length < 100) {
      toast({
        title: "Failed to capture image",
        description: "Please try again",
        variant: "destructive",
      });
      return;
    }
    
    const base64Data = dataUrl.split(',')[1];
    stopCamera();
    await processReceiptBase64(base64Data);
  };

  const openReceiptFilePicker = () => receiptFileInputRef.current?.click();

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';

    if (!file) return;

    if (cameraActive) stopCamera();

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const base64 = dataUrl.split(',')[1];
      if (!base64 || base64.length < 100) {
        toast({
          title: "Invalid image",
          description: "Please choose a clearer photo of the receipt",
          variant: "destructive",
        });
        return;
      }
      await processReceiptBase64(base64);
    } catch (readErr: any) {
      console.error('Receipt file read error:', readErr);
      toast({
        title: "Could not read file",
        description: readErr?.message || "Please try another photo",
        variant: "destructive",
      });
    }
  };

  const searchVehicle = async () => {
    const identifier = registration.trim().toUpperCase();

    if (!identifier) {
      toast({
        title: "Enter registration or disc number",
        description: "Please enter a vehicle register number or licence/disc number",
        variant: "destructive",
      });
      return;
    }

    // Try registration number first
    let { data } = await supabase
      .from('vehicles')
      .select(`
        *,
        taxi_owners (owner_name, contact_number)
      `)
      .eq('registration_number', identifier)
      .maybeSingle();

    // Fallback: try disc/licence number
    if (!data) {
      const res = await supabase
        .from('vehicles')
        .select(`
          *,
          taxi_owners (owner_name, contact_number)
        `)
        .eq('disc_number', identifier)
        .maybeSingle();
      data = res.data;
    }

    if (!data) {
      toast({
        title: "Vehicle not found",
        description: "No vehicle found with that registration or disc number.",
        variant: "destructive",
      });
      setVehicleFound(null);
      return;
    }

    setVehicleFound(data);
    toast({
      title: "Vehicle found",
      description: `${data.make || 'Vehicle'} owned by ${data.taxi_owners?.owner_name}`,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!vehicleFound) {
      toast({
        title: "No vehicle selected",
        description: "Please search and select a vehicle first",
        variant: "destructive",
      });
      return;
    }

    if (!litres || Number(litres) <= 0) {
      toast({
        title: "Invalid amount",
        description: "Please enter a valid litre amount",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      // Consume fuel from bulk purchases using FIFO
      const { data: fifoData, error: fifoError } = await supabase.rpc('consume_fuel_fifo', {
        litres_to_consume: Number(litres)
      });
      
      if (fifoError) throw fifoError;
      
      // Calculate weighted average cost from FIFO consumption
      let totalCost = 0;
      let bulkPurchaseId = null;
      if (fifoData && fifoData.length > 0) {
        for (const batch of fifoData) {
          totalCost += batch.litres_consumed * batch.cost_per_litre;
        }
        bulkPurchaseId = fifoData[0].batch_id;
      }
      const costPerLitre = fifoData && fifoData.length > 0 ? totalCost / Number(litres) : pricePerLitre;

      const { error } = await supabase.from('fuel_transactions').insert({
        vehicle_id: vehicleFound.id,
        attendant_id: user?.id,
        litres: Number(litres),
        price_per_litre: pricePerLitre,
        cost_per_litre: costPerLitre,
        bulk_purchase_id: bulkPurchaseId,
        total_amount: totalAmount,
        rebate_amount: rebateAmount,
        meter_reading_before: meterBefore ? Number(meterBefore) : null,
        meter_reading_after: meterAfter ? Number(meterAfter) : null,
        disc_scan_verified: discVerified,
        meter_scan_verified: meterVerified,
      });

      if (error) throw error;

      toast({
        title: "Transaction recorded!",
        description: `${litres}L added for ${registration.toUpperCase()}. Rebate: R${rebateAmount.toFixed(2)}`,
      });

      // Reset form
      setRegistration('');
      setLitres('');
      setMeterBefore('');
      setMeterAfter('');
      setDiscVerified(false);
      setMeterVerified(false);
      setVehicleFound(null);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to record transaction",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-bold">Record Fuel Fill</h1>
          <p className="text-muted-foreground">
            Scan vehicle disc or enter details manually
          </p>
        </div>

        {/* Hidden canvas for image capture */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Hidden file inputs */}
        <input
          ref={receiptFileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleReceiptFileChange}
        />

        {/* Camera Scanner */}
        {cameraActive && (
          <div className="glass-card rounded-xl overflow-hidden animate-fade-in">
            <div className="relative">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full aspect-video object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className={`border-2 border-primary rounded-xl scan-pulse ${cameraMode === 'receipt' ? 'w-56 h-72' : 'w-64 h-40'}`} />
              </div>
              <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-4">
                <Button
                  onClick={cameraMode === 'receipt' ? captureAndProcessReceipt : captureAndProcessDisc}
                  variant="fuel"
                  size="lg"
                  disabled={(cameraMode === 'receipt' ? processingReceipt : processingOCR) || !videoReady}
                >
                  {(cameraMode === 'receipt' ? processingReceipt : processingOCR) ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : !videoReady ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Loading camera...
                    </>
                  ) : (
                    <>
                      <Camera className="h-5 w-5 mr-2" />
                      Capture {cameraMode === 'receipt' ? 'Receipt' : 'Disc'}
                    </>
                  )}
                </Button>
                <Button onClick={stopCamera} variant="destructive" size="lg">
                  <X className="h-5 w-5 mr-2" />
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Vehicle Search */}
          <div className="glass-card rounded-xl p-6 space-y-4">
            <h2 className="font-bold flex items-center gap-2">
              <ScanLine className="h-5 w-5 text-primary" />
              Vehicle Identification
            </h2>
            
            {/* Scan Disc Button */}
            {!cameraActive && !vehicleFound && (
              <Button
                type="button"
                variant="scan"
                className="w-full h-16 gap-2"
                onClick={() => startCamera('disc')}
                disabled={processingOCR}
              >
                {processingOCR ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Processing OCR...
                  </>
                ) : (
                  <>
                    <Camera className="h-5 w-5" />
                    Scan Vehicle Disc
                  </>
                )}
              </Button>
            )}

            <div className="flex gap-3">
              <div className="flex-1">
                <Label htmlFor="registration">Or Enter Registration Manually</Label>
                <Input
                  id="registration"
                  placeholder="e.g., ND 123 456"
                  value={registration}
                  onChange={(e) => setRegistration(e.target.value.toUpperCase())}
                  className="font-mono text-lg"
                />
              </div>
              <div className="flex items-end">
                <Button type="button" onClick={searchVehicle} variant="secondary">
                  Search
                </Button>
              </div>
            </div>

            {vehicleFound && (
              <div className="p-4 rounded-lg bg-success/10 border border-success/20 animate-fade-in">
                <div className="flex items-center gap-3">
                  <Check className="h-5 w-5 text-success" />
                  <div>
                    <p className="font-bold">{vehicleFound.make} {vehicleFound.model}</p>
                    <p className="text-sm text-muted-foreground">
                      Owner: {vehicleFound.taxi_owners?.owner_name}
                    </p>
                    {discVerified && (
                      <p className="text-xs text-success mt-1">✓ Disc verified by scan</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Meter Scan Button */}
            {vehicleFound && (
              <Button
                type="button"
                variant={meterVerified ? "success" : "scan"}
                className="w-full h-12 gap-2"
                onClick={() => setMeterVerified(true)}
              >
                <Camera className="h-5 w-5" />
                {meterVerified ? 'Meter Verified ✓' : 'Scan Meter Reading (Optional)'}
              </Button>
            )}
          </div>

          {/* Fuel Amount */}
          <div className="glass-card rounded-xl p-6 space-y-4">
            <h2 className="font-bold flex items-center gap-2">
              <Fuel className="h-5 w-5 text-primary" />
              Fuel Details
            </h2>

            {/* Scan Receipt Button - only show when vehicle is verified */}
            {vehicleFound && !cameraActive && (
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="scan"
                  className="flex-1 h-12 gap-2"
                  onClick={() => startCamera('receipt')}
                  disabled={processingReceipt}
                >
                  {processingReceipt ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Receipt className="h-5 w-5" />
                      Scan Receipt
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 gap-2"
                  onClick={openReceiptFilePicker}
                  disabled={processingReceipt}
                >
                  <Upload className="h-5 w-5" />
                  Upload
                </Button>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="litres">Litres</Label>
                <Input
                  id="litres"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={litres}
                  onChange={(e) => setLitres(e.target.value)}
                  className="font-mono text-2xl h-14"
                />
              </div>
              <div>
                <Label>Price per Litre</Label>
                <div className="meter-display h-14 flex items-center text-xl">
                  {loadingPricing ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : pricePerLitre > 0 ? (
                    `R${pricePerLitre.toFixed(2)}`
                  ) : (
                    <span className="text-destructive text-sm">No stock</span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="meterBefore">Meter Before (optional)</Label>
                <Input
                  id="meterBefore"
                  type="number"
                  placeholder="00000.00"
                  value={meterBefore}
                  onChange={(e) => setMeterBefore(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <Label htmlFor="meterAfter">Meter After (optional)</Label>
                <Input
                  id="meterAfter"
                  type="number"
                  placeholder="00000.00"
                  value={meterAfter}
                  onChange={(e) => setMeterAfter(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>
          </div>

          {/* Summary */}
          <div className="glass-card rounded-xl p-6 space-y-4">
            <h2 className="font-bold flex items-center gap-2">
              <Calculator className="h-5 w-5 text-primary" />
              Transaction Summary
            </h2>

            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-muted-foreground">Fuel Amount</span>
                <span className="font-mono font-bold text-lg">{litres || '0'}L</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-muted-foreground">Total Cost</span>
                <span className="font-mono font-bold text-lg">R{totalAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center py-2 bg-success/10 rounded-lg px-3">
                <span className="text-success font-medium">Rebate Earned</span>
                <span className="font-mono font-bold text-lg text-success">
                  R{rebateAmount.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <Button
            type="submit"
            variant="fuel"
            size="xl"
            className="w-full"
            disabled={loading || !vehicleFound}
          >
            {loading ? 'Recording...' : 'Record Transaction'}
          </Button>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default FillFuel;
