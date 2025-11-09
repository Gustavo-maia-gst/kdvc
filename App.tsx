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

const bleManager = new BleManager();
const SERVICE_UUID = '12345678-1234-1234-1234-1234567890ab';

export default function App() {
  const [devices, setDevices] = useState<Device[]>([]);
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
      BleAdvertiser.setCompanyId(0x1234);
      BleAdvertiser.broadcast(SERVICE_UUID, [0x01], {
        connectable: true,
        includeDeviceName: false,
      })
        .then(s => {
          console.log('Advertising iniciado');
          setBroadcasting(true);
          console.log('conectado com ' + s);
        })
        .catch(err => console.log(err));
    } catch (e) {
      console.log('Erro no advertising:', e);
      setBroadcasting(false);
    }
  };

  const stopAdvertising = async () => {
    try {
      BleAdvertiser.stopBroadcast();
      console.log('Advertising parado');
      setBroadcasting(false);
    } catch (e) {
      console.log('Erro ao parar advertising:', e);
    }
  };

  const startScan = async () => {
    if (!allowed) return Alert.alert('Erro', 'Permissões BLE não concedidas');

    setDevices([]);
    try {
      bleManager
        .startDeviceScan(null, null, (error, device) => {
          if (error) {
            console.log('Erro no scan:', error);
            return;
          }
          if (device && device.name) {
            setDevices(prev =>
              prev.find(d => d.id === device.id) ? prev : [...prev, device],
            );
          }
        })
        .then(() => {
          setScanning(true);
          console.log('Scan iniciado');
        })
        .catch(err => {
          console.log(err);
        });
    } catch (err) {
      console.error('Erro ao iniciar scan:', err);
      setScanning(false);
    }
  };

  const stopScan = () => {
    bleManager.stopDeviceScan();
    setScanning(false);
    console.log('Scan parado');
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

  const handleDevicePress = (device: Device) => {
    Alert.alert('Dispositivo selecionado', device.name || 'Sem nome');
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
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.device}
                onPress={() => handleDevicePress(item)}
              >
                <Text>{item.name}</Text>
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
