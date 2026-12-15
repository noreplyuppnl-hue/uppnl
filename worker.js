<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>मास्टर एडमिन पैनल (CMS) - भारतीय पशुपालन निगम लिमिटेड</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" rel="stylesheet">
</head>
<body class="bg-light">

  <nav class="navbar navbar-dark px-3" style="background: #0b3d75;">
    <span class="navbar-brand fw-bold"><i class="fa-solid fa-shield-halved me-2 text-warning"></i>BPNL मास्टर एडमिन कंट्रोल पैनल</span>
    <a href="/" target="_blank" class="btn btn-warning btn-sm fw-bold">लाइव वेबसाइट देखें ↗</a>
  </nav>

  <div class="container my-4">
    <div id="loginBox" class="card shadow-sm mx-auto p-4" style="max-width: 420px;">
      <h5 class="fw-bold text-center text-primary mb-3">एडमिन लॉगिन</h5>
      <input type="password" id="adminPass" class="form-control mb-3" placeholder="पासवर्ड दर्ज करें">
      <button onclick="loginAdmin()" class="btn btn-primary w-100 fw-bold">लॉगिन करें</button>
    </div>

    <div id="dashboardBox" class="d-none">
      <!-- LIVE COLLECTION SUMMARY CARDS (PayU Money + Razorpay) -->
      <div class="row g-3 mb-4">
        <div class="col-md-3 col-6">
          <div class="card shadow-sm border-0 border-start border-4 border-success p-3 h-100">
            <div class="small fw-bold text-success">PayU Money कलेक्शन</div>
            <div class="fs-4 fw-bold text-dark mt-1">₹<span id="card_payu_amt">0</span></div>
            <small class="text-muted"><span id="card_payu_cnt">0</span> कैंडिडेट Paid</small>
          </div>
        </div>
        <div class="col-md-3 col-6">
          <div class="card shadow-sm border-0 border-start border-4 border-primary p-3 h-100">
            <div class="small fw-bold text-primary">Razorpay कलेक्शन</div>
            <div class="fs-4 fw-bold text-dark mt-1">₹<span id="card_rzp_amt">0</span></div>
            <small class="text-muted"><span id="card_rzp_cnt">0</span> कैंडिडेट Paid</small>
          </div>
        </div>
        <div class="col-md-3 col-6">
          <div class="card shadow-sm border-0 border-start border-4 border-danger p-3 h-100 bg-white">
            <div class="small fw-bold text-danger">कुल कलेक्शन (Total Paid)</div>
            <div class="fs-4 fw-bold text-success mt-1">₹<span id="card_total_amt">0</span></div>
            <small class="text-muted">कुल <span id="card_total_cnt">0</span> सफल भुगतान</small>
          </div>
        </div>
        <div class="col-md-3 col-6">
          <div class="card shadow-sm border-0 border-start border-4 border-warning p-3 h-100 bg-white">
            <div class="small fw-bold text-dark">कुल पंजीकरण आवेदन</div>
            <div class="fs-4 fw-bold text-primary mt-1"><span id="card_all_apps">0</span></div>
            <small class="text-muted">Paid + Unpaid कुल फॉर्म</small>
          </div>
        </div>
      </div>

      <ul class="nav nav-tabs mb-3 fw-bold" id="adminTabs">
        <li class="nav-item"><button class="nav-link active" data-bs-toggle="tab" data-bs-target="#tabPaidApps">1. Fees Paid व Admit Card (<span id="paidCount">0</span>)</button></li>
        <li class="nav-item"><button class="nav-link text-danger" data-bs-toggle="tab" data-bs-target="#tabExamControl">2. Online Test, Camera व Result (<span id="examQCount">0</span> Qs)</button></li>
        <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#tabAllApps">3. सभी आवेदन (<span id="appCount">0</span>)</button></li>
        <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#tabFeeSettings">4. PayU Money, Razorpay व UR/OBC/EWS/SC/ST फीस</button></li>
        <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#tabNotices">5. नोटिस बोर्ड</button></li>
        <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#tabMenuPages">6. मेन्यू व पेजेस</button></li>
        <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#tabGeneral">7. Logo व संपूर्ण वेबसाइट कंटेंट</button></li>
      </ul>

      <div class="tab-content">
        <!-- TAB 1: FEES PAID & BULK ADMIT CARD -->
        <div class="tab-pane fade show active" id="tabPaidApps">
          <div class="card shadow-sm p-4 border-top border-4 border-success">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <div>
                <h5 class="fw-bold text-success mb-0">शुल्क जमा करने वाले अभ्यर्थी (Fees Paid Candidates)</h5>
                <small class="text-muted">एक साथ सभी Paid अभ्यर्थियों का Admit Card जारी करें या व्यक्तिगत एडिट करें</small>
              </div>
              <div class="d-flex flex-wrap gap-2 align-items-center">
                <button onclick="openBulkAdmitModal()" class="btn btn-warning btn-sm fw-bold text-dark shadow-sm">
                  <i class="fa-solid fa-id-card-clip me-1"></i> एक साथ सभी Paid का Admit Card जारी करें
                </button>
                <button onclick="bulkRevokeAdmit()" class="btn btn-outline-danger btn-sm fw-bold">
                  सभी Admit Card रोकें
                </button>
                <select id="gatewayFilter" onchange="filterPaidByGateway()" class="form-select form-select-sm fw-bold" style="width: 175px;">
                  <option value="ALL">सभी Gateways</option>
                  <option value="PayU Money">केवल PayU Money</option>
                  <option value="Razorpay">केवल Razorpay</option>
                </select>
                <button onclick="loadApplications()" class="btn btn-outline-success btn-sm fw-bold"><i class="fa-solid fa-rotate"></i></button>
              </div>
            </div>
            <div class="table-responsive">
              <table class="table table-bordered table-striped align-middle small">
                <thead class="table-success">
                  <tr>
                    <th>पंजीकरण नं. / वर्ग</th>
                    <th>अभ्यर्थी का नाम व पिता</th>
                    <th>पद / मोबाइल</th>
                    <th>शुल्क / Transaction ID / Gateway</th>
                    <th>फ़ोटो</th>
                    <th>एडमिट कार्ड व एक्शन</th>
                  </tr>
                </thead>
                <tbody id="paidTableBody"></tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- TAB 2: BULK TEST ALLOW, CAMERA & CUSTOM RESULT CONTROL -->
        <div class="tab-pane fade" id="tabExamControl">
          <div class="card shadow-sm p-4 border-top border-4 border-danger mb-4">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <div>
                <h5 class="fw-bold text-danger mb-0"><i class="fa-solid fa-video me-1"></i> एक साथ Test Allow, कैमरा मॉनिटरिंग व Result नियंत्रण</h5>
                <small class="text-muted">एक क्लिक में सभी का टेस्ट चालू/बंद करें और अपने अनुसार स्कोर व रिजल्ट जारी करें</small>
              </div>
              <div class="d-flex flex-wrap gap-2">
                <button onclick="bulkToggleTest(true, false)" class="btn btn-primary btn-sm fw-bold">
                  <i class="fa-solid fa-check-double me-1"></i> एक साथ सभी का Test Allow करें
                </button>
                <button onclick="bulkToggleTest(true, true)" class="btn btn-outline-primary btn-sm fw-bold">
                  केवल Paid का Test Allow करें
                </button>
                <button onclick="bulkToggleTest(false, false)" class="btn btn-outline-danger btn-sm fw-bold">
                  सभी का Test रोकें
                </button>
                <button onclick="bulkToggleResult(true)" class="btn btn-success btn-sm fw-bold">
                  <i class="fa-solid fa-award me-1"></i> सभी Result एक साथ जारी करें
                </button>
                <button onclick="bulkToggleResult(false)" class="btn btn-outline-secondary btn-sm fw-bold">
                  सभी Result छिपाएं
                </button>
                <button onclick="loadApplications()" class="btn btn-dark btn-sm fw-bold"><i class="fa-solid fa-rotate"></i></button>
              </div>
            </div>

            <div class="table-responsive">
              <table class="table table-bordered table-striped align-middle small">
                <thead class="table-dark">
                  <tr>
                    <th>पंजीकरण नं. / नाम</th>
                    <th>टेस्ट अनुमति</th>
                    <th>परीक्षा स्थिति व स्कोर</th>
                    <th>लाइव कैमरा गतिविधि</th>
                    <th>रिजल्ट नियंत्रण (अपने अनुसार जारी करें)</th>
                  </tr>
                </thead>
                <tbody id="examCandidatesBody"></tbody>
              </table>
            </div>
          </div>

          <div class="card shadow-sm p-4">
            <h5 class="fw-bold text-primary mb-3"><i class="fa-solid fa-circle-question me-1"></i> परीक्षा सेटिंग एवं प्रश्न बैंक (Question Bank)</h5>
            <div class="row g-2 bg-light p-3 rounded border mb-3">
              <div class="col-md-5"><label class="small fw-bold">परीक्षा का नाम</label><input type="text" id="cfg_examTitle" class="form-control form-control-sm" value="BPNL ऑनलाइन पात्रता एवं चयन परीक्षा - 2026-27"></div>
              <div class="col-md-2"><label class="small fw-bold">समय (मिनट)</label><input type="number" id="cfg_examDuration" class="form-control form-control-sm" value="30"></div>
              <div class="col-md-2"><label class="small fw-bold">सही अंक (+)</label><input type="number" step="0.25" id="cfg_examPosMark" class="form-control form-control-sm" value="1"></div>
              <div class="col-md-2"><label class="small fw-bold">गलत अंक (-)</label><input type="number" step="0.25" id="cfg_examNegMark" class="form-control form-control-sm" value="0"></div>
              <div class="col-md-1 d-flex align-items-end"><button onclick="saveAllContent()" class="btn btn-success btn-sm w-100 fw-bold">Save</button></div>
            </div>

            <div class="border rounded p-3 mb-3 bg-white">
              <h6 class="fw-bold text-success mb-2">+ नया प्रश्न जोड़ें</h6>
              <div class="row g-2">
                <div class="col-12"><input type="text" id="newQText" class="form-control" placeholder="यहाँ प्रश्न लिखें..."></div>
                <div class="col-md-3"><input type="text" id="newOptA" class="form-control form-control-sm" placeholder="विकल्प (A)"></div>
                <div class="col-md-3"><input type="text" id="newOptB" class="form-control form-control-sm" placeholder="विकल्प (B)"></div>
                <div class="col-md-3"><input type="text" id="newOptC" class="form-control form-control-sm" placeholder="विकल्प (C)"></div>
                <div class="col-md-3"><input type="text" id="newOptD" class="form-control form-control-sm" placeholder="विकल्प (D)"></div>
                <div class="col-md-4">
                  <select id="newCorrectOpt" class="form-select form-select-sm fw-bold border-success">
                    <option value="A">सही उत्तर: विकल्प (A)</option><option value="B">सही उत्तर: विकल्प (B)</option><option value="C">सही उत्तर: विकल्प (C)</option><option value="D">सही उत्तर: विकल्प (D)</option>
                  </select>
                </div>
                <div class="col-md-4"><button onclick="addExamQuestion()" class="btn btn-primary btn-sm fw-bold px-4">प्रश्न जोड़ें</button></div>
              </div>
            </div>
            <div id="questionsListBox"></div>
          </div>
        </div>

        <!-- TAB 3: ALL APPLICATIONS -->
        <div class="tab-pane fade" id="tabAllApps">
          <div class="card shadow-sm p-4">
            <div class="d-flex justify-content-between align-items-center mb-3"><h5 class="fw-bold text-primary mb-0">सभी प्राप्त आवेदन</h5><button onclick="loadApplications()" class="btn btn-outline-primary btn-sm">रिफ्रेश करें</button></div>
            <div class="table-responsive">
              <table class="table table-bordered table-striped align-middle small">
                <thead class="table-primary"><tr><th>पंजीकरण नं. / वर्ग</th><th>अभ्यर्थी विवरण</th><th>संपर्क</th><th>पद</th><th>पेमेंट / फीस</th><th>फ़ोटो</th><th>डिलीट</th></tr></thead>
                <tbody id="appsTableBody"></tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- TAB 4: CATEGORY-WISE FEES (UR, EWS, OBC, SC, ST) + PAYU MONEY + RAZORPAY -->
        <div class="tab-pane fade" id="tabFeeSettings">
          <div class="card shadow-sm p-4">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h5 class="fw-bold text-primary mb-0"><i class="fa-solid fa-credit-card me-1"></i> श्रेणीवार आवेदन शुल्क (UR / EWS / OBC / SC / ST) एवं पेमेंट गेटवे</h5>
              <button onclick="saveAllContent()" class="btn btn-success fw-bold px-4">
                <i class="fa-solid fa-floppy-disk me-1"></i> सभी सेटिंग सेव करें
              </button>
            </div>

            <div class="border rounded p-3 mb-4 bg-light border-primary">
              <h6 class="fw-bold text-primary mb-2"><i class="fa-solid fa-indian-rupee-sign me-1"></i> श्रेणीवार आवेदन शुल्क निर्धारित करें (₹ INR में)</h6>
              <div class="row g-2">
                <div class="col-md col-6">
                  <label class="form-label small fw-bold">UR (General) *</label>
                  <input type="number" id="cfg_fee_ur" class="form-control fw-bold" placeholder="जैसे: 500">
                </div>
                <div class="col-md col-6">
                  <label class="form-label small fw-bold">EWS *</label>
                  <input type="number" id="cfg_fee_ews" class="form-control fw-bold" placeholder="जैसे: 400">
                </div>
                <div class="col-md col-6">
                  <label class="form-label small fw-bold">OBC *</label>
                  <input type="number" id="cfg_fee_obc" class="form-control fw-bold" placeholder="जैसे: 400">
                </div>
                <div class="col-md col-6">
                  <label class="form-label small fw-bold">SC *</label>
                  <input type="number" id="cfg_fee_sc" class="form-control fw-bold" placeholder="जैसे: 250">
                </div>
                <div class="col-md col-6">
                  <label class="form-label small fw-bold">ST *</label>
                  <input type="number" id="cfg_fee_st" class="form-control fw-bold" placeholder="जैसे: 250">
                </div>
              </div>
            </div>

            <div class="row g-3 mb-3">
              <div class="col-md-6">
                <label class="form-label fw-bold text-danger">कैंडिडेट को कौन-सा पेमेंट गेटवे दिखाएं?</label>
                <select id="cfg_pg_mode" class="form-select border-primary fw-semibold">
                  <option value="both">PayU Money और Razorpay दोनों दिखाएं</option>
                  <option value="payu">केवल PayU Money चलाएं</option>
                  <option value="razorpay">केवल Razorpay चलाएं</option>
                </select>
              </div>
            </div>

            <div class="row g-3 mb-4">
              <div class="col-md-6">
                <div class="border rounded p-3 bg-light h-100 border-success">
                  <div class="d-flex justify-content-between align-items-center border-bottom pb-2 mb-2">
                    <h6 class="fw-bold text-success mb-0"><i class="fa-solid fa-wallet me-1"></i> PayU Money Gateway Settings</h6>
                    <span class="badge bg-success">जमा: ₹<span id="box_payu_amt">0</span></span>
                  </div>
                  <div class="mb-2">
                    <label class="small fw-semibold">PayU Merchant Key *</label>
                    <input type="text" id="cfg_payu_key" class="form-control form-control-sm" placeholder="अपनी PayU Merchant Key डालें">
                  </div>
                  <div class="mb-2">
                    <label class="small fw-semibold">PayU Merchant Salt (v1 / 32-bit) *</label>
                    <input type="password" id="cfg_payu_salt" class="form-control form-control-sm" placeholder="अपना PayU Merchant Salt डालें">
                  </div>
                  <div>
                    <label class="small fw-semibold">PayU Environment Mode</label>
                    <select id="cfg_payu_env" class="form-select form-select-sm">
                      <option value="live">Live Mode (secure.payu.in)</option>
                      <option value="test">Test / Sandbox Mode (test.payu.in)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div class="col-md-6">
                <div class="border rounded p-3 bg-light h-100 border-primary">
                  <div class="d-flex justify-content-between align-items-center border-bottom pb-2 mb-2">
                    <h6 class="fw-bold text-primary mb-0"><i class="fa-solid fa-bolt me-1"></i> Razorpay Gateway Settings</h6>
                    <span class="badge bg-primary">जमा: ₹<span id="box_rzp_amt">0</span></span>
                  </div>
                  <div class="mb-2">
                    <label class="small fw-semibold">Razorpay Key ID *</label>
                    <input type="text" id="cfg_rzp_key" class="form-control form-control-sm" placeholder="rzp_live_xxxxxxxx या rzp_test_xxxxxxxx">
                  </div>
                  <div>
                    <label class="small fw-semibold">Razorpay Key Secret *</label>
                    <input type="password" id="cfg_rzp_secret" class="form-control form-control-sm" placeholder="Razorpay Key Secret डालें">
                  </div>
                </div>
              </div>
            </div>

            <div class="mb-3">
              <label class="form-label fw-bold text-success">आवेदित पद / योजनाएं (हर लाइन में एक)</label>
              <textarea id="cfg_schemes" class="form-control" rows="4"></textarea>
            </div>
            <button onclick="saveAllContent()" class="btn btn-success fw-bold px-5">फीस और पेमेंट गेटवे सेव करें</button>
          </div>
        </div>

        <!-- TAB 5: NOTICES -->
        <div class="tab-pane fade" id="tabNotices">
          <div class="card shadow-sm p-4">
            <h5 class="fw-bold text-primary mb-3">नया नोटिस जोड़ें</h5>
            <div class="row g-2">
              <div class="col-md-6"><input type="text" id="noticeTitle" class="form-control" placeholder="नोटिस शीर्षक"></div>
              <div class="col-md-3"><input type="text" id="noticeLink" class="form-control" placeholder="लिंक"></div>
              <div class="col-md-3"><button onclick="addNotice()" class="btn btn-success w-100 fw-bold">प्रकाशित करें</button></div>
            </div>
            <hr><div id="adminNoticesList" class="mt-2"></div>
          </div>
        </div>

        <!-- TAB 6: MENU & PAGES -->
        <div class="tab-pane fade" id="tabMenuPages">
          <div class="card shadow-sm p-4">
            <div class="d-flex justify-content-between align-items-center mb-3"><h5 class="fw-bold text-primary mb-0">मेन्यू नाम व पेजेस</h5><button onclick="saveAllContent()" class="btn btn-success fw-bold px-4">सेव करें</button></div>
            <div class="row g-3" id="menuPagesEditor"></div>
          </div>
        </div>

        <!-- TAB 7: LOGO UPLOADER & COMPLETE WEBSITE CONTENT -->
        <div class="tab-pane fade" id="tabGeneral">
          <div class="card shadow-sm p-4">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h5 class="fw-bold text-primary mb-0">संस्था का Logo एवं संपूर्ण वेबसाइट कंटेंट</h5>
              <button onclick="saveAllContent()" class="btn btn-success fw-bold px-4">सभी बदलाव सेव करें</button>
            </div>

            <div class="border rounded p-3 mb-4 bg-light border-primary">
              <h6 class="fw-bold text-primary mb-2"><i class="fa-solid fa-image me-1"></i> संस्था का लोगो (Full Rectangular / Square Logo Preview)</h6>
              <div class="row g-3 align-items-center">
                <div class="col-md-3 text-center">
                  <div id="logoPreviewBox" class="mx-auto d-flex align-items-center justify-content-center border rounded bg-white shadow-sm p-1" style="width: 150px; height: 78px; overflow: hidden;">
                    <i class="fa-solid fa-cow fs-2 text-warning"></i>
                  </div>
                  <small class="text-muted d-block mt-1">बिना कटे लाइव प्रीव्यू</small>
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-bold">कंप्यूटर / मोबाइल से नया Logo चुनें</label>
                  <input type="file" id="logoFileInput" accept="image/*" class="form-control form-control-sm" onchange="handleLogoUpload(event)">
                </div>
                <div class="col-md-5">
                  <label class="form-label small fw-bold">या सीधे Logo Image URL डालें</label>
                  <div class="input-group input-group-sm">
                    <input type="text" id="cfg_logoUrl" class="form-control" placeholder="https://..." oninput="updateLogoPreview(this.value)">
                    <button type="button" onclick="clearLogo()" class="btn btn-outline-danger">Remove</button>
                  </div>
                </div>
              </div>
            </div>

            <div class="row g-3">
              <div class="col-md-6"><label class="form-label fw-semibold">संस्था नाम (हिंदी)</label><input type="text" id="cfg_orgTitleHi" class="form-control"></div>
              <div class="col-md-6"><label class="form-label fw-semibold">संस्था नाम (अंग्रेजी)</label><input type="text" id="cfg_orgTitleEn" class="form-control"></div>
              <div class="col-12"><label class="form-label fw-semibold">उपशीर्षक</label><input type="text" id="cfg_orgSubtitle" class="form-control"></div>
              <div class="col-12"><label class="form-label fw-semibold">टिकर</label><textarea id="cfg_ticker" class="form-control" rows="2"></textarea></div>
              <div class="col-md-4"><input type="text" id="cfg_slide1Badge" class="form-control" placeholder="Slide 1 Badge"></div>
              <div class="col-md-8"><input type="text" id="cfg_slide1Title" class="form-control" placeholder="Slide 1 Title"></div>
              <div class="col-md-8"><input type="text" id="cfg_slide1Desc" class="form-control" placeholder="Slide 1 Desc"></div>
              <div class="col-md-4"><input type="text" id="cfg_slide1Img" class="form-control" placeholder="Slide 1 Img"></div>
              <div class="col-md-4"><input type="text" id="cfg_slide2Badge" class="form-control" placeholder="Slide 2 Badge"></div>
              <div class="col-md-8"><input type="text" id="cfg_slide2Title" class="form-control" placeholder="Slide 2 Title"></div>
              <div class="col-md-8"><input type="text" id="cfg_slide2Desc" class="form-control" placeholder="Slide 2 Desc"></div>
              <div class="col-md-4"><input type="text" id="cfg_slide2Img" class="form-control" placeholder="Slide 2 Img"></div>
              <div class="col-12"><label class="form-label fw-semibold">परिचय</label><textarea id="cfg_aboutBody" class="form-control" rows="3"></textarea></div>
              <div class="row g-3 mt-1" id="activitiesEditor"></div>
              <div class="row g-3 mt-1" id="statsEditor"></div>
              <div class="col-md-4"><label class="form-label fw-semibold">फ़ोन</label><input type="text" id="cfg_phone" class="form-control"></div>
              <div class="col-md-4"><label class="form-label fw-semibold">ईमेल</label><input type="text" id="cfg_email" class="form-control"></div>
              <div class="col-md-4"><label class="form-label fw-semibold">पता</label><input type="text" id="cfg_address" class="form-control"></div>
              <div class="col-12"><label class="form-label fw-semibold">फ़ुटर निर्देश</label><input type="text" id="cfg_footerNote" class="form-control"></div>
            </div>
            <div class="mt-4 text-end"><button onclick="saveAllContent()" class="btn btn-success fw-bold px-5">लाइव अपडेट करें</button></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: ISSUE ADMIT CARD (SINGLE & BULK) -->
  <div class="modal fade" id="admitIssueModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content border-0 shadow">
        <div class="modal-header text-white" style="background: #0b3d75;">
          <h5 class="modal-title fw-bold" id="admitModalHeading">प्रवेश पत्र (Admit Card) जारी करें</h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
          <input type="hidden" id="modalAppId">
          <input type="hidden" id="modalIsBulk" value="0">
          <div class="alert alert-info py-2 small mb-3" id="admitModalTargetInfo">
            <strong>अभ्यर्थी:</strong> <span id="modalCandName"></span> (<span id="modalCandReg" class="text-danger fw-bold"></span>)
          </div>
          <div class="mb-3"><label class="form-label fw-bold small">परीक्षा तिथि *</label><input type="text" id="modalExamDate" class="form-control" value="25-01-2027"></div>
          <div class="mb-3"><label class="form-label fw-bold small">परीक्षा समय एवं पाली *</label><input type="text" id="modalExamTime" class="form-control" value="प्रथम पाली - प्रातः 10:00 से 12:00 बजे"></div>
          <div class="mb-3"><label class="form-label fw-bold small">परीक्षा केंद्र कोड एवं पता *</label><textarea id="modalExamCenter" class="form-control" rows="2">[Center Code: 211042] राजकीय इंटर कॉलेज परीक्षा केंद्र, लखनऊ</textarea></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary btn-sm" data-bs-dismiss="modal">रद्द करें</button>
          <button type="button" onclick="confirmIssueAdmit()" class="btn btn-success fw-bold px-4" id="confirmAdmitBtn">जारी करें</button>
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: CUSTOM RESULT EDIT & PUBLISH -->
  <div class="modal fade" id="customResultModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content border-0 shadow">
        <div class="modal-header bg-success text-white">
          <h5 class="modal-title fw-bold"><i class="fa-solid fa-award me-1"></i> अपने अनुसार Result एडिट व जारी करें</h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
          <input type="hidden" id="resModalAppId">
          <div class="alert alert-success py-2 small mb-3">
            <strong>अभ्यर्थी:</strong> <span id="resModalName"></span> (<span id="resModalReg" class="fw-bold"></span>)
          </div>
          <div class="row g-2 mb-3">
            <div class="col-6">
              <label class="form-label fw-bold small">प्राप्तांक (Obtained Marks) *</label>
              <input type="number" step="0.25" id="resModalScore" class="form-control fw-bold" placeholder="जैसे: 85">
            </div>
            <div class="col-6">
              <label class="form-label fw-bold small">पूर्णांक (Total Marks) *</label>
              <input type="number" step="0.25" id="resModalTotal" class="form-control fw-bold" placeholder="जैसे: 100">
            </div>
          </div>
          <div class="mb-3">
            <label class="form-label fw-bold small">रिजल्ट स्टेटस / रिमार्क (Candidate को दिखेगा)</label>
            <input type="text" id="resModalSummary" class="form-control" placeholder="जैसे: QUALIFIED / SELECTED FOR TRAINING">
          </div>
          <div class="form-check">
            <input class="form-check-input" type="checkbox" id="resModalPublishCheck" checked>
            <label class="form-check-label fw-bold small text-success" for="resModalPublishCheck">
              अभी कैंडिडेट डैशबोर्ड पर Result लाइव (Publish) करें
            </label>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary btn-sm" data-bs-dismiss="modal">रद्द करें</button>
          <button type="button" onclick="saveCustomResult()" class="btn btn-success fw-bold px-4">Result सेव व जारी करें</button>
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: CAMERA PROCTOR LOGS -->
  <div class="modal fade" id="proctorModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
      <div class="modal-content border-0 shadow">
        <div class="modal-header bg-dark text-white">
          <h5 class="modal-title fw-bold"><i class="fa-solid fa-camera text-danger me-2"></i>कैमरा निगरानी रिकॉर्ड (<span id="procCandTitle"></span>)</h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body"><div class="row g-3" id="proctorGallery"></div></div>
      </div>
    </div>
  </div>

  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>
  <script>
    let savedPassword = "", allApplicationsCache = [];
    const DEFAULT_NAV_PAGES = {
      home: { label: "मुख पृष्ठ" },
      org: { label: "संगठन", title: "संगठन का परिचय", body: "भारतीय पशुपालन निगम लिमिटेड (BPNL) ग्रामीण अर्थव्यवस्था को सुदृढ़ करने वाला संस्थान है।" },
      centers: { label: "निगम के केंद्र", title: "निगम के केंद्र", body: "1. पशुपालक सेवा केंद्र\n2. पशुपालन ज्ञान केंद्र\n3. दुग्धधारा बिक्री केंद्र" },
      training: { label: "प्रशिक्षण कार्यक्रम", title: "प्रशिक्षण कार्यक्रम", body: "• पशु स्वास्थ्य कार्यकर्ता प्रशिक्षण (AHW)\n• डेयरी उद्यमिता विकास प्रशिक्षण" },
      schemes: { label: "योजनाएं एवं गतिविधियां", title: "योजनाएं", body: "• राष्ट्रीय पशुधन संवर्धन अभियान\n• संतुलित पशु आहार वितरण" },
      contact: { label: "संपर्क करें", title: "संपर्क", body: "प्रधान कार्यालय: लखनऊ, उत्तर प्रदेश | +91 95200 63490" }
    };

    let currentContent = {
      fee_ur: "500", fee_ews: "400", fee_obc: "400", fee_sc: "250", fee_st: "250",
      pg_mode: "both",
      payu_key: "", payu_salt: "", payu_env: "live",
      rzp_key: "", rzp_secret: "",
      logoUrl: "",
      examTitle: "BPNL ऑनलाइन पात्रता एवं चयन परीक्षा - 2026-27", examDuration: "30", examPosMark: "1", examNegMark: "0",
      orgTitleHi: "भारतीय पशुपालन निगम लिमिटेड", orgTitleEn: "BHARATIYA PASHUPALAN NIGAM LIMITED", orgSubtitle: "ग्रामीण पशुपालन विकास, प्रशिक्षण एवं स्वरोजगार संस्थान",
      phone: "+91 95200 63490", email: "info@bpnl.in", address: "प्रधान कार्यालय: लखनऊ, उत्तर प्रदेश", footerNote: "पंजीकरण नंबर व ईमेल जांचते रहें।",
      ticker: "भारतीय पशुपालन निगम लिमिटेड में वर्ष 2026-27 के अंतर्गत ऑनलाइन आवेदन प्रारंभ हैं।",
      slide1Badge: "ग्रामीण विकास", slide1Title: "पशुपालकों की समृद्धि एवं स्वरोजगार प्रशिक्षण", slide1Desc: "ग्राम पंचायत स्तर पर पशुपालक सेवा केंद्रों की स्थापना तथा शिक्षित युवाओं को प्रशिक्षण।", slide1Img: "https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=1350&q=80",
      slide2Badge: "पशु आहार", slide2Title: "उन्नत पशु आहार एवं परामर्श सेवा", slide2Desc: "वैज्ञानिक पद्धति पर आधारित प्रशिक्षण कार्यक्रम।", slide2Img: "https://images.unsplash.com/photo-1516467508483-a7212febe31a?auto=format&fit=crop&w=1350&q=80",
      aboutBody: "भारतीय पशुपालन निगम लिमिटेड ग्रामीण क्षेत्रों में पशुपालन व्यवसाय को लाभकारी बनाने तथा रोजगार के अवसर सृजित करने के लिए प्रतिबद्ध है।",
      navPages: DEFAULT_NAV_PAGES,
      activities: [
        { icon: "fa-graduation-cap", title: "प्रशिक्षण कार्यक्रम", desc: "व्यावहारिक कौशल प्रशिक्षण।" },
        { icon: "fa-briefcase", title: "रोजगार के अवसर", desc: "ग्राम व ब्लॉक स्तर पर नियुक्तियां।" },
        { icon: "fa-house-medical", title: "पशुपालक सेवा केंद्र", desc: "प्राथमिक पशु चिकित्सा सलाह।" },
        { icon: "fa-wheat-awn", title: "पशु आहार उत्पाद", desc: "संतुलित पशु आहार वितरण।" },
        { icon: "fa-book-open-reader", title: "ज्ञान केंद्र", desc: "सरकारी योजनाओं की जानकारी।" },
        { icon: "fa-handshake", title: "डीलरशिप केंद्र", desc: "दुग्धधारा बिक्री केंद्र।" }
      ],
      stats: [{ num: "75", label: "जनपद" }, { num: "825+", label: "विकास खंड" }, { num: "15,000+", label: "कार्यकर्ता" }, { num: "50,000+", label: "पशुपालक" }],
      schemes: ["पशु स्वास्थ्य कार्यकर्ता प्रशिक्षण (AHW)", "पशुपालक सेवा केंद्र संचालक", "डेयरी उद्यमिता विकास प्रशिक्षण"]
    };

    function updateLogoPreview(src) {
      const box = document.getElementById('logoPreviewBox');
      if (src && src.trim()) box.innerHTML = `<img src="${src.trim()}" style="max-width:100%; max-height:100%; object-fit:contain;">`;
      else box.innerHTML = `<i class="fa-solid fa-cow fs-2 text-warning"></i>`;
    }

    function clearLogo() {
      document.getElementById('cfg_logoUrl').value = '';
      document.getElementById('logoFileInput').value = '';
      updateLogoPreview('');
    }

    function handleLogoUpload(e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(ev) {
        const img = new Image();
        img.onload = function() {
          const canvas = document.createElement('canvas');
          const maxW = 360, maxH = 160;
          let w = img.width, h = img.height;
          const ratio = Math.min(maxW / w, maxH / h, 1);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/png');
          document.getElementById('cfg_logoUrl').value = dataUrl;
          updateLogoPreview(dataUrl);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    }

    async function loginAdmin() {
      const pass = document.getElementById('adminPass').value;
      const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'list', password: pass }) });
      const data = await res.json();
      if (data.success) {
        savedPassword = pass;
        document.getElementById('loginBox').classList.add('d-none');
        document.getElementById('dashboardBox').classList.remove('d-none');
        renderApplications(data.applications);
        loadAdminNotices(); loadAdminContent(); loadExamQuestions();
      } else alert(data.error || 'गलत पासवर्ड');
    }

    async function loadAdminContent() {
      try {
        const res = await fetch('/api/site-content?admin=1');
        const data = await res.json();
        if (data.success && data.content) {
          currentContent = { ...currentContent, ...data.content, navPages: { ...DEFAULT_NAV_PAGES, ...(data.content.navPages || {}) } };
        }
      } catch (e) {}
      populateEditors();
    }

    function populateEditors() {
      const fields = [
        'fee_ur','fee_ews','fee_obc','fee_sc','fee_st',
        'pg_mode','payu_key','payu_salt','payu_env','rzp_key','rzp_secret',
        'logoUrl','examTitle','examDuration','examPosMark','examNegMark',
        'orgTitleHi','orgTitleEn','orgSubtitle','ticker',
        'slide1Badge','slide1Title','slide1Desc','slide1Img',
        'slide2Badge','slide2Title','slide2Desc','slide2Img',
        'aboutBody','phone','email','address','footerNote'
      ];
      fields.forEach(f => { const el = document.getElementById('cfg_' + f); if (el) el.value = currentContent[f] || ''; });
      updateLogoPreview(currentContent.logoUrl || '');
      document.getElementById('cfg_schemes').value = (currentContent.schemes || []).join('\n');

      const np = currentContent.navPages || DEFAULT_NAV_PAGES;
      const keys = ['home', 'org', 'centers', 'training', 'schemes', 'contact'];
      document.getElementById('menuPagesEditor').innerHTML = keys.map((k, idx) => {
        const item = np[k] || DEFAULT_NAV_PAGES[k];
        if (k === 'home') return `<div class="col-md-6"><div class="border rounded p-3 bg-light h-100"><label class="fw-bold text-primary small mb-1">मेन्यू #1</label><input type="text" id="np_label_${k}" class="form-control" value="${item.label || ''}"></div></div>`;
        return `<div class="col-md-6"><div class="border rounded p-3 bg-light h-100"><label class="fw-bold text-primary small mb-1">मेन्यू #${idx + 1}</label><input type="text" id="np_label_${k}" class="form-control mb-2" value="${item.label || ''}"><input type="text" id="np_title_${k}" class="form-control mb-2" value="${item.title || ''}"><textarea id="np_body_${k}" class="form-control" rows="3">${item.body || ''}</textarea></div></div>`;
      }).join('');

      document.getElementById('activitiesEditor').innerHTML = (currentContent.activities || []).map((act, idx) => `<div class="col-md-6"><div class="border rounded p-3 bg-light"><input type="text" id="act_title_${idx}" class="form-control mb-2" value="${act.title}"><textarea id="act_desc_${idx}" class="form-control" rows="2">${act.desc}</textarea></div></div>`).join('');
      document.getElementById('statsEditor').innerHTML = (currentContent.stats || []).map((st, idx) => `<div class="col-md-3 col-6"><div class="border rounded p-2 bg-light"><input type="text" id="stat_num_${idx}" class="form-control mb-1" value="${st.num}"><input type="text" id="stat_lbl_${idx}" class="form-control" value="${st.label}"></div></div>`).join('');
    }

    async function saveAllContent() {
      const fields = [
        'fee_ur','fee_ews','fee_obc','fee_sc','fee_st',
        'pg_mode','payu_key','payu_salt','payu_env','rzp_key','rzp_secret',
        'logoUrl','examTitle','examDuration','examPosMark','examNegMark',
        'orgTitleHi','orgTitleEn','orgSubtitle','ticker',
        'slide1Badge','slide1Title','slide1Desc','slide1Img',
        'slide2Badge','slide2Title','slide2Desc','slide2Img',
        'aboutBody','phone','email','address','footerNote'
      ];
      fields.forEach(f => { const el = document.getElementById('cfg_' + f); if (el) currentContent[f] = el.value; });
      currentContent.aboutHeading = currentContent.orgTitleHi;
      currentContent.schemes = document.getElementById('cfg_schemes').value.split('\n').map(s => s.trim()).filter(Boolean);

      const keys = ['home', 'org', 'centers', 'training', 'schemes', 'contact'];
      const updatedNav = {};
      keys.forEach(k => { updatedNav[k] = { label: document.getElementById(`np_label_${k}`).value, title: k === 'home' ? '' : document.getElementById(`np_title_${k}`).value, body: k === 'home' ? '' : document.getElementById(`np_body_${k}`).value }; });
      currentContent.navPages = updatedNav;
      currentContent.activities = (currentContent.activities || []).map((act, idx) => ({ icon: act.icon, title: document.getElementById(`act_title_${idx}`).value, desc: document.getElementById(`act_desc_${idx}`).value }));
      currentContent.stats = (currentContent.stats || []).map((st, idx) => ({ num: document.getElementById(`stat_num_${idx}`).value, label: document.getElementById(`stat_lbl_${idx}`).value }));

      const res = await fetch('/api/site-content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: savedPassword, content: currentContent }) });
      const data = await res.json();
      if (data.success) { alert('सभी सेटिंग्स सफलतापूर्वक सेव हो गई हैं!'); loadAdminContent(); }
      else alert('त्रुटि: ' + (data.error || 'सेव नहीं हो पाया'));
    }

    async function loadExamQuestions() {
      const res = await fetch('/api/exam/questions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'list', password: savedPassword }) });
      const data = await res.json();
      if (data.success) {
        const qs = data.questions || [];
        document.getElementById('examQCount').innerText = qs.length;
        const box = document.getElementById('questionsListBox');
        if (!qs.length) { box.innerHTML = '<p class="text-muted small">अभी तक कोई प्रश्न नहीं जोड़ा गया है।</p>'; return; }
        box.innerHTML = qs.map((q, i) => `
          <div class="border rounded p-2 mb-2 bg-white d-flex justify-content-between align-items-start gap-2">
            <div class="small"><strong>Q${i + 1}. ${q.q_text}</strong><br><span class="text-muted">(A) ${q.opt_a} | (B) ${q.opt_b} | (C) ${q.opt_c} | (D) ${q.opt_d}</span> — <span class="badge bg-success">सही: ${q.correct_opt}</span></div>
            <button onclick="deleteExamQuestion(${q.id})" class="btn btn-danger btn-sm py-0">हटाएं</button>
          </div>
        `).join('');
      }
    }

    async function addExamQuestion() {
      const q_text = document.getElementById('newQText').value.trim();
      const opt_a = document.getElementById('newOptA').value.trim();
      const opt_b = document.getElementById('newOptB').value.trim();
      const opt_c = document.getElementById('newOptC').value.trim();
      const opt_d = document.getElementById('newOptD').value.trim();
      const correct_opt = document.getElementById('newCorrectOpt').value;
      if (!q_text || !opt_a || !opt_b || !opt_c || !opt_d) return alert("कृपया प्रश्न और चारों विकल्प भरें।");
      const res = await fetch('/api/exam/questions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'add', password: savedPassword, q_text, opt_a, opt_b, opt_c, opt_d, correct_opt }) });
      const data = await res.json();
      if (data.success) { ['newQText','newOptA','newOptB','newOptC','newOptD'].forEach(id => document.getElementById(id).value = ''); loadExamQuestions(); }
    }

    async function deleteExamQuestion(id) {
      const res = await fetch('/api/exam/questions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', password: savedPassword, id }) });
      if ((await res.json()).success) loadExamQuestions();
    }

    // SINGLE & BULK TEST ALLOW
    async function toggleTestAllow(id, allow) {
      const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'toggle_test', password: savedPassword, id, allow }) });
      if ((await res.json()).success) loadApplications();
    }

    async function bulkToggleTest(allow, onlyPaid) {
      const msg = allow
        ? (onlyPaid ? "क्या आप सभी PAID अभ्यर्थियों की परीक्षा की अनुमति (Allow) एक साथ चालू करना चाहते हैं?" : "क्या आप सभी पंजीकृत अभ्यर्थियों की परीक्षा की अनुमति (Allow) एक साथ चालू करना चाहते हैं?")
        : "क्या आप एक साथ सभी अभ्यर्थियों की परीक्षा की अनुमति रोकना चाहते हैं?";
      if (!confirm(msg)) return;
      const res = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'bulk_toggle_test', password: savedPassword, allow, only_paid: onlyPaid })
      });
      if ((await res.json()).success) {
        alert(allow ? "सभी चयनित अभ्यर्थियों का Test Allow हो गया है!" : "सभी का Test रोक दिया गया है।");
        loadApplications();
      }
    }

    async function resetCandidateTest(id, regNo) {
      if (!confirm(`क्या आप ${regNo} का टेस्ट रीसेट करके दोबारा परीक्षा देने की अनुमति देना चाहते हैं?`)) return;
      const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reset_test', password: savedPassword, id }) });
      if ((await res.json()).success) loadApplications();
    }

    // SINGLE, CUSTOM & BULK RESULT CONTROL
    async function toggleResultRelease(id, release) {
      const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'toggle_result', password: savedPassword, id, release }) });
      if ((await res.json()).success) { alert(release ? "रिजल्ट जारी कर दिया गया है!" : "रिजल्ट छिपा दिया गया है।"); loadApplications(); }
    }

    async function bulkToggleResult(release) {
      if (!confirm(release ? "क्या आप परीक्षा दे चुके सभी अभ्यर्थियों का Result एक साथ जारी करना चाहते हैं?" : "क्या आप सभी अभ्यर्थियों का Result छिपाना चाहते हैं?")) return;
      const res = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'bulk_toggle_result', password: savedPassword, release })
      });
      if ((await res.json()).success) {
        alert(release ? "सभी अभ्यर्थियों का Result एक साथ जारी हो गया है!" : "सभी Result छिपा दिए गए हैं।");
        loadApplications();
      }
    }

    function openCustomResultModal(appId) {
      const a = allApplicationsCache.find(x => x.id === appId);
      if (!a) return;
      document.getElementById('resModalAppId').value = a.id;
      document.getElementById('resModalName').innerText = a.full_name;
      document.getElementById('resModalReg').innerText = a.reg_no;
      document.getElementById('resModalScore').value = a.test_score || 0;
      document.getElementById('resModalTotal').value = a.test_total || 100;
      document.getElementById('resModalSummary').value = a.test_summary || "QUALIFIED / PASSED";
      document.getElementById('resModalPublishCheck').checked = true;
      new bootstrap.Modal(document.getElementById('customResultModal')).show();
    }

    async function saveCustomResult() {
      const id = document.getElementById('resModalAppId').value;
      const test_score = document.getElementById('resModalScore').value;
      const test_total = document.getElementById('resModalTotal').value;
      const test_summary = document.getElementById('resModalSummary').value.trim();
      const release = document.getElementById('resModalPublishCheck').checked;

      const res = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'custom_result', password: savedPassword, id, test_score, test_total, test_summary, release })
      });
      if ((await res.json()).success) {
        bootstrap.Modal.getInstance(document.getElementById('customResultModal')).hide();
        alert("अभ्यर्थी का Result अपडेट और जारी कर दिया गया है!");
        loadApplications();
      }
    }

    function viewProctorLogs(appId) {
      const app = allApplicationsCache.find(x => x.id === appId);
      if (!app) return;
      document.getElementById('procCandTitle').innerText = `${app.full_name} (${app.reg_no})`;
      let logs = [];
      try { logs = JSON.parse(app.proctor_logs || '[]'); } catch (e) {}
      const gal = document.getElementById('proctorGallery');
      if (!logs.length) gal.innerHTML = '<div class="col-12 text-center text-muted py-3">कोई कैमरा फ़ोटो रिकॉर्ड नहीं हुई है।</div>';
      else gal.innerHTML = logs.map(l => `<div class="col-md-4 col-6"><div class="border rounded p-2 bg-light text-center"><img src="${l.img}" class="img-fluid rounded mb-1" style="max-height:150px;"><div class="small fw-bold text-dark">${l.note}</div><div class="text-muted" style="font-size:11px;">समय: ${l.time}</div></div></div>`).join('');
      new bootstrap.Modal(document.getElementById('proctorModal')).show();
    }

    async function loadApplications() {
      const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'list', password: savedPassword }) });
      const data = await res.json();
      if (data.success) renderApplications(data.applications);
    }

    async function deleteCandidate(appId, regNo, fullName) {
      if (!confirm(`क्या आप वाकई "${fullName}" (${regNo}) का डेटा डिलीट करना चाहते हैं?`)) return;
      const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', password: savedPassword, id: appId }) });
      if ((await res.json()).success) loadApplications();
    }

    // SINGLE & BULK ADMIT CARD MODALS
    function openAdmitModal(id, regNo, fullName, existingDate, existingTime, existingCenter) {
      document.getElementById('modalIsBulk').value = "0";
      document.getElementById('modalAppId').value = id;
      document.getElementById('admitModalHeading').innerText = "प्रवेश पत्र (Admit Card) जारी करें";
      document.getElementById('admitModalTargetInfo').innerHTML = `<strong>अभ्यर्थी:</strong> ${fullName} (<span class="text-danger fw-bold">${regNo}</span>)`;
      document.getElementById('confirmAdmitBtn').innerText = "जारी करें";
      if (existingDate) document.getElementById('modalExamDate').value = existingDate;
      if (existingTime) document.getElementById('modalExamTime').value = existingTime;
      if (existingCenter) document.getElementById('modalExamCenter').value = existingCenter;
      new bootstrap.Modal(document.getElementById('admitIssueModal')).show();
    }

    function openBulkAdmitModal() {
      const paidCount = allApplicationsCache.filter(a => a.payment_status === 'PAID').length;
      if (!paidCount) return alert("अभी कोई भी Fees Paid अभ्यर्थी उपलब्ध नहीं है।");
      document.getElementById('modalIsBulk').value = "1";
      document.getElementById('admitModalHeading').innerText = "एक साथ सभी Paid का Admit Card जारी करें";
      document.getElementById('admitModalTargetInfo').innerHTML = `<strong>कुल लाभार्थी:</strong> सभी <span class="text-danger fw-bold">${paidCount} Fees Paid</span> अभ्यर्थियों का प्रवेश पत्र एक साथ जारी हो जाएगा।`;
      document.getElementById('confirmAdmitBtn').innerText = `सभी (${paidCount}) का Admit Card जारी करें`;
      new bootstrap.Modal(document.getElementById('admitIssueModal')).show();
    }

    async function confirmIssueAdmit() {
      const isBulk = document.getElementById('modalIsBulk').value === "1";
      const appId = document.getElementById('modalAppId').value;
      const exam_date = document.getElementById('modalExamDate').value.trim();
      const exam_time = document.getElementById('modalExamTime').value.trim();
      const exam_center = document.getElementById('modalExamCenter').value.trim();
      if (!exam_date || !exam_center) return alert("कृपया परीक्षा तिथि और परीक्षा केंद्र भरें।");

      const payload = isBulk
        ? { action: 'bulk_issue_admit', password: savedPassword, exam_date, exam_time, exam_center }
        : { action: 'issue_admit', password: savedPassword, id: appId, exam_date, exam_time, exam_center };

      const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (data.success) {
        bootstrap.Modal.getInstance(document.getElementById('admitIssueModal')).hide();
        alert(isBulk ? "सभी Fees Paid अभ्यर्थियों का Admit Card एक साथ जारी हो गया है!" : "Admit Card जारी हो गया है!");
        loadApplications();
      } else alert(data.error || "त्रुटि हुई");
    }

    async function revokeAdmitCard(appId, regNo) {
      if (!confirm(`क्या आप ${regNo} का Admit Card रोकना चाहते हैं?`)) return;
      const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'revoke_admit', password: savedPassword, id: appId }) });
      if ((await res.json()).success) loadApplications();
    }

    async function bulkRevokeAdmit() {
      if (!confirm("क्या आप एक साथ सभी अभ्यर्थियों का Admit Card रोकना चाहते हैं?")) return;
      const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'bulk_revoke_admit', password: savedPassword }) });
      if ((await res.json()).success) {
        alert("सभी के Admit Card रोक दिए गए हैं।");
        loadApplications();
      }
    }

    function updateCollectionCards(paidApps, totalAppsCount) {
      let payuAmt = 0, payuCnt = 0, rzpAmt = 0, rzpCnt = 0, totAmt = 0;
      paidApps.forEach(a => {
        const amt = Number(a.fee_amount || 0);
        totAmt += amt;
        if (a.payment_account === 'PayU Money') { payuAmt += amt; payuCnt++; }
        else { rzpAmt += amt; rzpCnt++; }
      });

      document.getElementById('card_payu_amt').innerText = payuAmt.toLocaleString('en-IN');
      document.getElementById('card_payu_cnt').innerText = payuCnt;
      document.getElementById('box_payu_amt').innerText = payuAmt.toLocaleString('en-IN');

      document.getElementById('card_rzp_amt').innerText = rzpAmt.toLocaleString('en-IN');
      document.getElementById('card_rzp_cnt').innerText = rzpCnt;
      document.getElementById('box_rzp_amt').innerText = rzpAmt.toLocaleString('en-IN');

      document.getElementById('card_total_amt').innerText = totAmt.toLocaleString('en-IN');
      document.getElementById('card_total_cnt').innerText = paidApps.length;
      document.getElementById('card_all_apps').innerText = totalAppsCount;
    }

    function filterPaidByGateway() {
      const selected = document.getElementById('gatewayFilter').value;
      const paidApps = allApplicationsCache.filter(a => a.payment_status === 'PAID');
      renderPaidRows(selected === 'ALL' ? paidApps : paidApps.filter(a => (a.payment_account || 'Razorpay') === selected));
    }

    function renderPaidRows(paidApps) {
      const paidBody = document.getElementById('paidTableBody');
      if (!paidApps.length) { paidBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">कोई शुल्क भुगतान रिकॉर्ड नहीं है।</td></tr>'; return; }
      paidBody.innerHTML = paidApps.map(a => `
        <tr>
          <td class="fw-bold text-primary">${a.reg_no}<br><span class="badge bg-secondary">${a.category || 'UR'}</span></td>
          <td><strong>${a.full_name}</strong><br><small>पिता: ${a.father_name}</small></td>
          <td>${a.scheme_name}<br><small>${a.mobile}</small></td>
          <td>
            <span class="badge bg-success">₹${a.fee_amount} PAID</span>
            <span class="badge bg-dark ms-1">${a.payment_account || 'Online'}</span>
            <br><small class="fw-bold">ID: ${a.transaction_id}</small>
          </td>
          <td class="text-center">${a.photo_data ? `<img src="${a.photo_data}" style="width:42px;height:52px;object-fit:cover;">` : '-'}</td>
          <td>
            ${Number(a.admit_issued) === 1
              ? `<span class="badge bg-primary mb-1">Admit Card जारी है</span><br><button onclick='openAdmitModal(${a.id}, "${a.reg_no}", "${a.full_name}", ${JSON.stringify(a.exam_date||"")}, ${JSON.stringify(a.exam_time||"")}, ${JSON.stringify(a.exam_center||"")})' class="btn btn-outline-primary btn-sm py-0">Edit</button> <button onclick="revokeAdmitCard(${a.id}, '${a.reg_no}')" class="btn btn-outline-warning btn-sm py-0">रोकें</button>`
              : `<button onclick='openAdmitModal(${a.id}, "${a.reg_no}", "${a.full_name}", "", "", "")' class="btn btn-warning btn-sm fw-bold mb-1">Admit Card जारी करें</button>`
            }
            <button onclick="deleteCandidate(${a.id}, '${a.reg_no}', '${a.full_name}')" class="btn btn-danger btn-sm py-0 ms-1"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>
      `).join('');
    }

    function renderExamCandidates(apps) {
      const tbody = document.getElementById('examCandidatesBody');
      if (!apps.length) { tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">कोई कैंडिडेट उपलब्ध नहीं है।</td></tr>'; return; }
      tbody.innerHTML = apps.map(a => `
        <tr>
          <td><strong class="text-primary">${a.reg_no}</strong> — ${a.full_name}<br><span class="badge ${a.payment_status === 'PAID' ? 'bg-success' : 'bg-danger'}">${a.payment_status}</span></td>
          <td>
            ${Number(a.test_allowed) === 1
              ? `<span class="badge bg-success mb-1">Test Allowed</span><br><button onclick="toggleTestAllow(${a.id}, false)" class="btn btn-outline-danger btn-sm py-0">अनुमति रोकें</button>`
              : `<button onclick="toggleTestAllow(${a.id}, true)" class="btn btn-primary btn-sm fw-bold">Test Allow करें</button>`
            }
          </td>
          <td>
            ${Number(a.test_submitted) === 1
              ? `<span class="badge bg-info text-dark">Submitted</span> <strong>Score: ${a.test_score}/${a.test_total}</strong><br><small class="text-muted">${a.test_summary || ''}</small><br><button onclick="resetCandidateTest(${a.id}, '${a.reg_no}')" class="btn btn-outline-secondary btn-sm py-0 mt-1">Re-test Reset</button>`
              : `<span class="text-muted">परीक्षा नहीं दी है</span>`
            }
          </td>
          <td><button onclick="viewProctorLogs(${a.id})" class="btn btn-dark btn-sm"><i class="fa-solid fa-camera text-warning me-1"></i> Camera Photos देखें</button></td>
          <td>
            ${Number(a.result_released) === 1
              ? `<span class="badge bg-success mb-1">Result जारी है (${a.test_score}/${a.test_total})</span><br>
                 <button onclick="openCustomResultModal(${a.id})" class="btn btn-outline-primary btn-sm py-0">Edit Score</button>
                 <button onclick="toggleResultRelease(${a.id}, false)" class="btn btn-outline-warning btn-sm py-0">छिपाएं</button>`
              : `${Number(a.test_submitted) === 1
                  ? `<button onclick="toggleResultRelease(${a.id}, true)" class="btn btn-success btn-sm fw-bold mb-1">Result जारी करें</button> `
                  : ``}
                 <button onclick="openCustomResultModal(${a.id})" class="btn btn-outline-success btn-sm py-0">Custom Result</button>`
            }
          </td>
        </tr>
      `).join('');
    }

    function renderApplications(apps) {
      allApplicationsCache = apps;
      document.getElementById('appCount').innerText = apps.length;
      const paidApps = apps.filter(a => a.payment_status === 'PAID');
      document.getElementById('paidCount').innerText = paidApps.length;
      updateCollectionCards(paidApps, apps.length); filterPaidByGateway(); renderExamCandidates(apps);

      const tbody = document.getElementById('appsTableBody');
      if (!apps.length) { tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">अभी तक कोई आवेदन नहीं आया है।</td></tr>'; return; }
      tbody.innerHTML = apps.map(a => `
        <tr>
          <td class="fw-bold text-primary">${a.reg_no}<br><span class="badge bg-secondary">${a.category || 'UR'}</span></td>
          <td><strong>${a.full_name}</strong><br><small>पिता: ${a.father_name || '-'}</small></td>
          <td>${a.mobile}<br><small class="text-muted">${a.email || '-'}</small></td>
          <td><strong>${a.scheme_name}</strong></td>
          <td>${a.payment_status === 'PAID' ? `<span class="badge bg-success">PAID (₹${a.fee_amount})</span> <span class="badge bg-dark">${a.payment_account || ''}</span>` : `<span class="badge bg-danger">UNPAID (₹${a.fee_amount || '-'})</span>`}</td>
          <td class="text-center">${a.photo_data ? `<img src="${a.photo_data}" style="width:42px;height:52px;object-fit:cover;">` : '-'}</td>
          <td class="text-center"><button onclick="deleteCandidate(${a.id}, '${a.reg_no}', '${a.full_name}')" class="btn btn-danger btn-sm"><i class="fa-solid fa-trash"></i></button></td>
        </tr>
      `).join('');
    }

    async function loadAdminNotices() {
      const res = await fetch('/api/notices');
      const data = await res.json();
      const box = document.getElementById('adminNoticesList');
      if (data.success && data.notices.length) box.innerHTML = data.notices.map(n => `<div class="d-flex justify-content-between align-items-center border-bottom py-2"><span>${n.title}</span><button onclick="deleteNotice(${n.id})" class="btn btn-danger btn-sm">हटाएं</button></div>`).join('');
      else box.innerHTML = '<p class="text-muted small">कोई कस्टम नोटिस नहीं है।</p>';
    }

    async function addNotice() {
      const title = document.getElementById('noticeTitle').value.trim();
      const link = document.getElementById('noticeLink').value.trim() || '/apply.html';
      if (!title) return alert('कृपया नोटिस शीर्षक लिखें');
      const res = await fetch('/api/notices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: savedPassword, title, link, is_new: true }) });
      if ((await res.json()).success) { document.getElementById('noticeTitle').value = ''; document.getElementById('noticeLink').value = ''; loadAdminNotices(); }
    }

    async function deleteNotice(id) {
      const res = await fetch('/api/notices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: savedPassword, action: 'delete', id }) });
      if ((await res.json()).success) loadAdminNotices();
    }
  </script>
</body>
</html>