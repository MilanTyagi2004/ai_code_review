import React, { useRef } from 'react';
import Editor from '@monaco-editor/react';
import { Upload, Play, FileCode, AlertCircle, RotateCcw } from 'lucide-react';

const SAMPLE_CODES = {
  clean: `package samples;

/**
 * CleanSample represents well-designed, clean Java code following
 * SOLID principles, clean code conventions, and best practices.
 * Expected violations: 0.
 */
public final class CleanSample {

    private final String serviceName;
    private final int timeoutSeconds;

    public CleanSample(String serviceName, int timeoutSeconds) {
        if (serviceName == null || serviceName.isBlank()) {
            throw new IllegalArgumentException("Service name must not be blank");
        }
        if (timeoutSeconds <= 0) {
            throw new IllegalArgumentException("Timeout must be positive");
        }
        this.serviceName = serviceName;
        this.timeoutSeconds = timeoutSeconds;
    }

    public String formatEndpoint(String path) {
        if (path == null) {
            return this.serviceName + "/v1/default";
        }
        return this.serviceName + "/v1/" + path.trim();
    }

    public boolean isValidTimeout(int value) {
        return value > 0 && value <= this.timeoutSeconds;
    }

    public String getServiceName() {
        return this.serviceName;
    }

    public int getTimeoutSeconds() {
        return this.timeoutSeconds;
    }
}`,

  calculator: `package samples;

/**
 * ComplexCalculator demonstrates Cyclomatic Complexity, Cognitive Complexity,
 * Deeply Nested Conditions, and Excessive Parameter List smells.
 */
public class ComplexCalculator {

    // Smell: ExcessiveParameterList (6 parameters)
    public double computeTaxAndDiscount(double basePrice, double taxRate, double discountRate,
                                         int customerTier, boolean isHoliday, boolean isVip) {
        double result = basePrice;

        // Smells: AvoidDeeplyNestedIfStmts & CollapsibleIfStatements & High Complexity
        if (basePrice > 0) {
            if (taxRate >= 0) {
                if (discountRate >= 0) {
                    if (customerTier > 0) {
                        if (customerTier == 1) {
                            result = basePrice * (1 + taxRate) * 0.95;
                        } else if (customerTier == 2) {
                            result = basePrice * (1 + taxRate) * 0.90;
                        } else if (customerTier == 3) {
                            result = basePrice * (1 + taxRate) * 0.85;
                        } else {
                            result = basePrice * (1 + taxRate);
                        }
                    }
                }
            }
        }

        // Additional complexity branches (Cyclomatic Complexity > 10)
        if (isHoliday) {
            if (isVip) {
                result -= 25.0;
            } else {
                result -= 10.0;
            }
        } else {
            if (isVip) {
                result -= 15.0;
            }
        }

        if (result < 0) {
            result = 0.0;
        }

        return result;
    }
}`,

  godClass: `package samples;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * GodOrderManager illustrates God Class / Large Class smell,
 * Feature Envy (manipulating OrderData internals), and Long Method.
 */
public class GodOrderManager {

    // Smell: DataClass
    public static class OrderData {
        public String orderId;
        public String customerEmail;
        public double subtotal;
        public double tax;
        public double shippingFee;
        public double total;
        public String status;
        public List<String> items = new ArrayList<>();
    }

    private final Map<String, OrderData> orders = new HashMap<>();
    private int counter = 0;

    // Smell: Long Method and Feature Envy
    public OrderData processAndFulfillOrder(String id, String email, List<String> rawItems,
                                             double taxRate, double discountPercent, boolean rush) {
        OrderData order = new OrderData();
        order.orderId = id;
        order.customerEmail = email;
        order.status = "PENDING";

        double calculatedSubtotal = 0.0;
        for (String item : rawItems) {
            order.items.add(item);
            if (item.startsWith("PROMO_")) {
                calculatedSubtotal += 10.0;
            } else if (item.startsWith("PREMIUM_")) {
                calculatedSubtotal += 50.0;
            } else {
                calculatedSubtotal += 20.0;
            }
        }

        if (discountPercent > 0) {
            calculatedSubtotal -= (calculatedSubtotal * (discountPercent / 100.0));
        }

        double calculatedTax = calculatedSubtotal * taxRate;
        double calculatedShipping = rush ? 25.0 : 5.0;

        order.subtotal = calculatedSubtotal;
        order.tax = calculatedTax;
        order.shippingFee = calculatedShipping;
        order.total = calculatedSubtotal + calculatedTax + calculatedShipping;

        if (order.total > 500.0) {
            order.status = "VIP_APPROVED";
        } else {
            order.status = "STANDARD_APPROVED";
        }

        orders.put(id, order);
        counter++;
        return order;
    }
}`,

  leak: `package samples;

import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;

/**
 * ResourceLeakDemo demonstrates EmptyCatchBlock, CloseResource leak,
 * and UnusedPrivateField smells.
 */
public class ResourceLeakDemo {

    // Smell: UnusedPrivateField
    private String unusedSecretKey = "sk_unused_debug_value";

    // Smell: CloseResource leak (FileInputStream / FileOutputStream unclosed)
    public void copyFileUnsafe(String sourcePath, String destPath) {
        FileInputStream in = null;
        FileOutputStream out = null;
        try {
            in = new FileInputStream(sourcePath);
            out = new FileOutputStream(destPath);
            byte[] buffer = new byte[1024];
            int bytesRead;
            while ((bytesRead = in.read(buffer)) != -1) {
                out.write(buffer, 0, bytesRead);
            }
        } catch (IOException e) {
            // Smell: EmptyCatchBlock & AvoidPrintStackTrace
            e.printStackTrace();
        }
        // Missing finally block to close 'in' and 'out'
    }

    // Smell: EmptyCatchBlock
    public void processData(String input) {
        try {
            int parsed = Integer.parseInt(input);
            System.out.println("Value: " + parsed);
        } catch (NumberFormatException e) {
            // Smell: Empty catch block ignoring failure
        }
    }
}`
};

export default function CodeInput({
  code,
  setCode,
  fileName,
  setFileName,
  selectedMode,
  setSelectedMode,
  onAnalyze,
  isLoading,
  error
}) {
  const fileInputRef = useRef(null);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.java')) {
      alert('Invalid file: Please upload a valid .java source code file.');
      return;
    }

    if (file.size > 500 * 1024) {
      alert('File too large: Maximum supported Java source file size is 500 KB.');
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      setCode(event.target.result || '');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const loadSample = (sampleKey, sampleName) => {
    setCode(SAMPLE_CODES[sampleKey]);
    setFileName(sampleName);
  };

  const handleEditorWillMount = (monaco) => {
    monaco.editor.defineTheme('enterprise-light', {
      base: 'vs',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '0550AE', fontStyle: 'bold' },
        { token: 'type', foreground: '1F2328' },
        { token: 'comment', foreground: '6E7781', fontStyle: 'italic' },
        { token: 'string', foreground: '0A3069' },
        { token: 'number', foreground: '0550AE' }
      ],
      colors: {
        'editor.background': '#FFFFFF',
        'editor.foreground': '#1F2328',
        'editor.lineHighlightBackground': '#F8FAFC',
        'editor.lineHighlightBorder': '#EEF2F6',
        'editorLineNumber.foreground': '#8C959F',
        'editorLineNumber.activeForeground': '#1F2328',
        'editorGutter.background': '#F8FAFC',
        'editor.selectionBackground': '#DDF4FF',
        'editorIndentGuide.background': '#E2E8F0',
        'editorIndentGuide.activeBackground': '#CBD5E1'
      }
    });
  };

  const lineCount = code ? code.split('\n').length : 0;
  const sizeKb = ((new Blob([code || '']).size) / 1024).toFixed(1);

  return (
    <div className="workspace-grid" id="code-workspace-view">
      {/* Left Main Section (~75%): IDE Editor Workspace */}
      <div className="editor-card" id="code-editor-container">
        <div className="editor-toolbar">
          <div className="toolbar-file-info" id="active-file-indicator">
            <FileCode size={16} color="#0969DA" />
            <span style={{ fontWeight: 600 }}>{fileName}</span>
            <span className="toolbar-file-badge">
              {lineCount} {lineCount === 1 ? 'line' : 'lines'}
            </span>
          </div>

          <div className="toolbar-actions">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".java"
              style={{ display: 'none' }}
              id="file-upload-input"
            />
            <button
              id="upload-java-file-btn"
              type="button"
              className="btn-secondary"
              onClick={() => fileInputRef.current?.click()}
              title="Upload local .java source file"
            >
              <Upload size={14} />
              <span>Upload Java File</span>
            </button>

            <button
              id="clear-editor-btn"
              type="button"
              className="btn-secondary"
              onClick={() => setCode('')}
              title="Clear code editor"
            >
              <RotateCcw size={14} />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0 }} id="monaco-wrapper">
          <Editor
            height="100%"
            language="java"
            theme="enterprise-light"
            beforeMount={handleEditorWillMount}
            value={code}
            onChange={(val) => setCode(val || '')}
            options={{
              minimap: { enabled: false },
              fontSize: 13.5,
              lineHeight: 21,
              fontFamily: "'JetBrains Mono', 'SFMono-Regular', Consolas, monospace",
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 4,
              renderLineHighlight: 'all',
              lineNumbers: 'on',
              glyphMargin: false,
              folding: true,
              padding: { top: 12, bottom: 12 },
              scrollbar: {
                verticalScrollbarSize: 10,
                horizontalScrollbarSize: 10
              }
            }}
          />
        </div>

        <div className="editor-footer-bar">
          <span>Language: Java (JDK 17+)</span>
          <span>UTF-8 &bull; {sizeKb} KB / 500 KB max</span>
        </div>
      </div>

      {/* Right Sidebar (~25%): Review Configuration & Benchmark Samples */}
      <aside className="control-panel" id="analysis-control-panel">
        {/* Review Type Selection */}
        <div>
          <h2 className="sidebar-section-heading">Select Review Type</h2>

          <div className="review-options-list" role="radiogroup" aria-label="Select Review Type">
            {/* Option 1: Static Analysis (PMD) */}
            <label
              id="mode-selector-static"
              className={`mode-card ${selectedMode === 'static' ? 'selected' : ''}`}
              onClick={() => setSelectedMode('static')}
            >
              <input
                type="radio"
                name="reviewMode"
                className="mode-radio"
                value="static"
                checked={selectedMode === 'static'}
                onChange={() => setSelectedMode('static')}
              />
              <div className="mode-content">
                <div className="mode-header">
                  <span className="mode-title">Static Analysis (PMD)</span>
                </div>
                <p className="mode-desc">
                  Rule-based code analysis. Detects code smells, complexity and coding standard violations.
                </p>
              </div>
            </label>

            {/* Option 2: Code Quality Review */}
            <label
              id="mode-selector-ai"
              className={`mode-card ${selectedMode === 'ai' ? 'selected' : ''}`}
              onClick={() => setSelectedMode('ai')}
            >
              <input
                type="radio"
                name="reviewMode"
                className="mode-radio"
                value="ai"
                checked={selectedMode === 'ai'}
                onChange={() => setSelectedMode('ai')}
              />
              <div className="mode-content">
                <div className="mode-header">
                  <span className="mode-title">Code Quality Review</span>
                </div>
                <p className="mode-desc">
                  Analyzes readability, maintainability and software design.
                </p>
              </div>
            </label>

            {/* Option 3: Grounded Hybrid Review */}
            <label
              id="mode-selector-hybrid"
              className={`mode-card ${selectedMode === 'hybrid' ? 'selected' : ''}`}
              onClick={() => setSelectedMode('hybrid')}
            >
              <input
                type="radio"
                name="reviewMode"
                className="mode-radio"
                value="hybrid"
                checked={selectedMode === 'hybrid'}
                onChange={() => setSelectedMode('hybrid')}
              />
              <div className="mode-content">
                <div className="mode-header">
                  <span className="mode-title">Grounded Hybrid Review</span>
                </div>
                <p className="mode-desc">
                  Combines deterministic static analysis with contextual AI explanations and concrete code fixes.
                </p>
              </div>
            </label>
          </div>
        </div>

        <div className="sidebar-divider" />

        {/* Benchmark Samples */}
        <div>
          <h2 className="sidebar-section-heading">Benchmark Samples</h2>
          <div className="samples-grid">
            <button
              id="load-sample-clean"
              type="button"
              className={`sample-chip ${fileName === 'CleanSample.java' ? 'active' : ''}`}
              onClick={() => loadSample('clean', 'CleanSample.java')}
              title="Clean Java class (0 defects expected)"
            >
              Clean Baseline
            </button>
            <button
              id="load-sample-calculator"
              type="button"
              className={`sample-chip ${fileName === 'ComplexCalculator.java' ? 'active' : ''}`}
              onClick={() => loadSample('calculator', 'ComplexCalculator.java')}
              title="Cyclomatic & Cognitive Complexity"
            >
              Complex Methods
            </button>
            <button
              id="load-sample-god"
              type="button"
              className={`sample-chip ${fileName === 'GodOrderManager.java' ? 'active' : ''}`}
              onClick={() => loadSample('godClass', 'GodOrderManager.java')}
              title="God Class, Feature Envy, Data Class"
            >
              God Class &amp; Envy
            </button>
            <button
              id="load-sample-leak"
              type="button"
              className={`sample-chip ${fileName === 'ResourceLeakDemo.java' ? 'active' : ''}`}
              onClick={() => loadSample('leak', 'ResourceLeakDemo.java')}
              title="Resource Leaks & Empty Catch"
            >
              Resource Leaks
            </button>
          </div>
        </div>

        {/* Error notification if any */}
        {error && (
          <div
            id="analysis-error-banner"
            style={{
              padding: '0.75rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--status-error-bg)',
              border: '1px solid var(--status-error-border)',
              color: 'var(--status-error)',
              fontSize: '0.8rem',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.5rem',
              lineHeight: 1.45
            }}
          >
            <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Review Error:</strong> {error}
            </div>
          </div>
        )}

        {/* Execute Review Button */}
        <button
          id="start-analysis-submit-btn"
          type="button"
          className="btn-primary"
          onClick={onAnalyze}
          disabled={isLoading || !code.trim()}
        >
          {isLoading ? (
            <>
              <div className="spinner"></div>
              <span>Running Code Review...</span>
            </>
          ) : (
            <>
              <Play size={15} />
              <span>Run Code Review</span>
            </>
          )}
        </button>
      </aside>
    </div>
  );
}
