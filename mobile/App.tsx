import 'react-native-get-random-values';
import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  FlatList,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  View,
} from 'react-native';
import { BleManager, Device } from 'react-native-ble-plx';
import BleAdvertiser from 'react-native-ble-advertiser';
import { request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import { NativeEventEmitter, NativeModules } from 'react-native';

const bleManager = new BleManager();
const SERVICE_UUID = '12345678-1234-1234-1234-1234567890ab';
const eventEmitter = new NativeEventEmitter(NativeModules.BLEAdvertiser);

export type BleDiscovery = {
  deviceAddress: string;
  deviceName: string | null;
  txPower: number;
  advFlags: number;
  rssi: number;
  serviceUuids: string[];
};

export default function App() {
  const [devices, setDevices] = useState<BleDiscovery[]>([]);
  const [allowed, setAllowed] = useState<boolean>(false);
  const [scanning, setScanning] = useState<boolean>(false);
  const [broadcasting, setBroadcasting] = useState<boolean>(false);

  const requestPermissions = async () => {
    if (Platform.OS !== 'android') return true;

    const permissions = [
      PERMISSIONS.ANDROID.BLUETOOTH_SCAN,
      PERMISSIONS.ANDROID.BLUETOOTH_CONNECT,
      PERMISSIONS.ANDROID.BLUETOOTH_ADVERTISE,
      PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
    ];

    const results = await Promise.all(permissions.map(p => request(p)));
    const allGranted = results.every(r => r === RESULTS.GRANTED);

    setAllowed(allGranted);
    if (!allGranted) console.warn('Permissões BLE negadas');
    return allGranted;
  };

  const startAdvertising = async () => {
    if (!allowed) return Alert.alert('Erro', 'Permissões BLE não concedidas');
    try {
      BleAdvertiser.setCompanyId(0x01);
      BleAdvertiser.broadcast(SERVICE_UUID, [0x01], {
        connectable: true,
        includeTxPowerLevel: true,
      })
        .then(s => {
          console.log('Advertising iniciado');
          setBroadcasting(true);
          console.log('conectado ' + s);
        })
        .catch(err => console.log(err));
    } catch (e) {
      console.log('Erro no advertising:', e);
      setBroadcasting(false);
    }
  };

  const stopAdvertising = async () => {
    try {
      BleAdvertiser.stopBroadcast()
        .then(success => {
          console.log('Advertising finalizado', success);
          setBroadcasting(false);
        })
        .catch(error => console.log('Erro ao finalizar advertising', error));
    } catch (e) {
      console.log('Erro ao parar advertising:', e);
    }
  };

  const startScan = async () => {
    if (!allowed) return Alert.alert('Erro', 'Permissões BLE não concedidas');

    setDevices([]);
    try {
      BleAdvertiser.setCompanyId(0x01); // Your Company's Code
      BleAdvertiser.scan([0x01], {}) // manufacturer data and options
        .then(success => {
          setScanning(true);
          console.log('Scan Successful', success);
        })
        .catch(error => {
          setScanning(false);
          console.log('Scan Error', error);
        });

      eventEmitter.addListener('onDeviceFound', (device: BleDiscovery) => {
        console.log(device);
        setDevices(prev => [
          ...prev.filter(d => d.deviceAddress !== device.deviceAddress),
          device,
        ]);
      });
    } catch (err) {
      console.error('Erro ao iniciar scan:', err);
      setScanning(false);
    }
  };

  const stopScan = () => {
    BleAdvertiser.stopScan()
      .then(success => {
        setScanning(true);
        console.log('Stop Scan Successful', success);
      })
      .catch(error => {
        setScanning(false);
        console.log('Stop Scan Error', error);
      });
  };

  useEffect(() => {
    // pede permissões mas não inicia nada automaticamente
    requestPermissions();

    return () => {
      bleManager.destroy();
      stopAdvertising();
      stopScan();
    };
  }, []);

  const handleDevicePress = (device: BleDiscovery) => {
    Alert.alert('Dispositivo selecionado', device.deviceAddress || 'Sem nome');
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.header}>BLE Scanner & Advertiser</Text>

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={[styles.button, scanning && styles.activeButton]}
          disabled={!allowed}
          onPress={() => {
            if (broadcasting) {
              Alert.alert(
                'Modo ativo',
                'Pare o advertising antes de escanear.',
              );
              return;
            }
            scanning ? stopScan() : startScan();
          }}
        >
          <Text style={styles.buttonText}>
            {scanning ? 'Parar Scan' : 'Iniciar Scan'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, broadcasting && styles.activeButton]}
          disabled={!allowed}
          onPress={() => {
            if (scanning) {
              Alert.alert('Modo ativo', 'Pare o scan antes de anunciar.');
              return;
            }
            broadcasting ? stopAdvertising() : startAdvertising();
          }}
        >
          <Text style={styles.buttonText}>
            {broadcasting ? 'Parar Advertising' : 'Iniciar Advertising'}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.statusText}>
        {scanning
          ? '📡 Scanning ativo'
          : broadcasting
          ? '📢 Advertising ativo'
          : 'Aguardando ação...'}
      </Text>

      {scanning && (
        <>
          <Text style={styles.title}>Dispositivos encontrados:</Text>
          <FlatList
            data={devices}
            keyExtractor={item => item.deviceAddress}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.device}
                onPress={() => handleDevicePress(item)}
              >
                <Text>{`${item.deviceAddress} - ${
                  item.deviceName || 'Sem nome'
                }`}</Text>
              </TouchableOpacity>
            )}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#fafafa' },
  header: { fontSize: 22, fontWeight: 'bold', marginBottom: 16 },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#007bff',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  activeButton: { backgroundColor: '#28a745' },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  statusText: {
    fontSize: 16,
    fontStyle: 'italic',
    textAlign: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
  device: { padding: 10, borderBottomWidth: 1, borderColor: '#ccc' },
});
